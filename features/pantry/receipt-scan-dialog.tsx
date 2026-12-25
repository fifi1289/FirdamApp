'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Loader2, Receipt, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { UpgradeDialog } from '@/components/plan/upgrade-prompt';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { callEdgeFunction, EdgeFunctionError } from '@/lib/supabase/functions';
import { applyPantryChanges, changesForAdding } from '@/lib/pantry/store';
import { matchScore } from '@/lib/pantry/units';
import { undoToast } from '@/features/pantry/cook-dialog';
import { PANTRY_UNITS, type PantryCategory, type PantryItem, type PantryUnit } from '@/types/database';
import { cn } from '@/lib/utils';
import { isNonFood } from '@/supabase/functions/_shared/kitchen-items';
import { tr, trn } from '@/lib/i18n';

interface ScannedItem {
  name: string;
  quantity: number;
  unit: PantryUnit;
  category: PantryCategory;
  staple: boolean;
  keep: boolean;
}

interface ScanResult {
  items: Omit<ScannedItem, 'keep'>[];
  /** Lines left out because they aren't halal. */
  skipped?: { name: string; reason: string }[];
  store: string | null;
  date: string | null;
  total: number | null;
  currency: string | null;
  used: number;
  limit: number;
}

/** Shrinks a phone photo to ~1600px JPEG so it uploads fast and stays readable. */
async function toDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Scan a receipt (Firdam Family): photo → list of food → check it → pantry.
 * Optionally ticks the items off the shopping list and records the spend.
 */
export function ReceiptScanDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<'pick' | 'reading' | 'review'>('pick');
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [items, setItems] = useState<ScannedItem[]>([]);
  const [tickList, setTickList] = useState(true);
  const [addSpend, setAddSpend] = useState(true);
  const [onListCount, setOnListCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep('pick');
    setPreview(null);
    setResult(null);
    setItems([]);
  }, [open]);

  const scan = async (file: File | undefined) => {
    if (!file) return;
    setStep('reading');
    try {
      const image = await toDataUrl(file);
      setPreview(image);
      const res = await callEdgeFunction<ScanResult>('receipt-scan', undefined, { body: { image } });
      if (!res.items.length) {
        toast.error(tr('We couldn’t find any food on that photo. Try a flatter, brighter photo of the whole receipt.'));
        setStep('pick');
        return;
      }
      if (res.skipped?.length) {
        toast.info(tr('Left out {0} item{1} that aren\'t halal', [res.skipped.length, res.skipped.length === 1 ? '' : 's']), {
          description: res.skipped.map((s) => s.name).join(', '),
        });
      }
      setResult(res);
      setItems(res.items.filter((i) => !isNonFood(i.name)).map((i) => ({ ...i, keep: true })));
      const { data: list } = await supabase.from('grocery_items').select('name').eq('checked', false);
      setOnListCount((list ?? []).filter((g) => res.items.some((i) => matchScore(g.name, i.name) >= 2 || matchScore(i.name, g.name) >= 2)).length);
      setStep('review');
    } catch (err) {
      if (err instanceof EdgeFunctionError && err.status === 402) setUpgradeOpen(true);
      toast.error(err instanceof Error ? err.message : tr('Could not read the receipt'));
      setStep('pick');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const update = (idx: number, patch: Partial<ScannedItem>) => setItems((cur) => cur.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const save = async () => {
    const kept = items.filter((i) => i.keep && i.name.trim());
    if (!kept.length) return;
    setSaving(true);
    try {
      const { data: pantry } = await supabase.from('pantry_items').select('*');
      const changes = changesForAdding(
        kept.map((i) => ({
          name: i.name.trim(),
          quantity: i.quantity,
          unit: i.unit,
          category: i.category,
          ...(i.staple ? { tracking: 'level' as const, level: 'full' as const } : {}),
        })),
        (pantry ?? []) as PantryItem[]
      );
      const label = `Receipt${result?.store ? ` — ${result.store}` : ''}`;
      const batch = await applyPantryChanges(changes, 'receipt', label);

      if (tickList && onListCount > 0) {
        const { data: list } = await supabase.from('grocery_items').select('id, name').eq('checked', false);
        const ids = (list ?? [])
          .filter((g) => kept.some((i) => matchScore(g.name, i.name) >= 2 || matchScore(i.name, g.name) >= 2))
          .map((g) => g.id);
        if (ids.length) await supabase.from('grocery_items').delete().in('id', ids);
      }
      if (addSpend && result?.total) {
        const { data: cats } = await supabase.from('budget_categories').select('id, name');
        const cat = (cats ?? []).find((c) => /grocer|food|shopping/i.test(c.name));
        await supabase.from('budget_transactions').insert({
          type: 'expense',
          amount: result.total,
          category_id: cat?.id ?? null,
          // The category says Groceries (translated); the description is just the store.
          description: result.store ?? null,
          occurred_on: result.date ?? todayISO(),
        });
      }
      window.dispatchEvent(new Event('pantry-items-changed'));
      window.dispatchEvent(new Event('grocery-items-changed'));
      onOpenChange(false);
      undoToast(tr('{0} items added from your receipt', [kept.length]), batch);
    } catch (err) {
      toast.error(tr('Could not save'), { description: err instanceof Error ? err.message : undefined });
    } finally {
      setSaving(false);
    }
  };

  const keptCount = items.filter((i) => i.keep).length;

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !saving && step !== 'reading' && onOpenChange(o)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-primary" /> {tr('Scan a receipt')}
            </DialogTitle>
            <DialogDescription>
              {tr('Take a photo of your shopping receipt. We’ll list the food on it — you check it, and it goes into your pantry.')}
            </DialogDescription>
          </DialogHeader>

          {step === 'pick' && (
            <div className="space-y-4">
                <>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => scan(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 px-6 py-10 text-center transition-colors hover:border-primary"
                  >
                    <Camera className="h-8 w-8 text-primary" />
                    <span className="font-semibold text-foreground">{tr('Take a photo or choose one')}</span>
                    <span className="text-xs text-muted-foreground">
                      {tr('Lay the receipt flat in good light, with the whole list in the picture.')}
                    </span>
                  </button>
                  <p className="text-center text-xs text-muted-foreground">{tr('Up to 30 receipts a month. The photo isn’t stored.')}</p>
                </>
            </div>
          )}

          {step === 'reading' && (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              {preview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={preview} alt={tr('Your receipt')} className="max-h-48 rounded-xl border border-border object-contain opacity-70" />
              )}
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> {tr('Reading your receipt… (about 10 seconds)')}
              </p>
            </div>
          )}

          {step === 'review' && result && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {result.store ? <span className="font-medium text-foreground">{trn(result.store)}</span> : tr('Receipt')}
                {result.date && ` · ${result.date}`}
                {result.total != null && tr(' · total {0}{1}', [result.total.toFixed(2), result.currency ? ` ${result.currency}` : ''])}
                {' · '}{tr('untick anything that’s wrong or not for the pantry.')}
              </p>
              <ul className="divide-y divide-border rounded-xl border border-border">
                {items.map((it, idx) => (
                  <li key={idx} className={cn('flex flex-wrap items-center gap-2 px-3 py-2', !it.keep && 'opacity-50')}>
                    <Checkbox checked={it.keep} onCheckedChange={(v) => update(idx, { keep: !!v })} aria-label={tr('Keep {0}', [it.name])} />
                    <Input value={it.name} onChange={(e) => update(idx, { name: e.target.value })} className="h-8 min-w-[9rem] flex-1 text-sm" aria-label={tr('Item name')} />
                    {it.staple ? (
                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{tr('staple · full')}</span>
                    ) : (
                      <>
                        <Input
                          type="number"
                          min={0}
                          step="any"
                          value={it.quantity}
                          onChange={(e) => update(idx, { quantity: Number(e.target.value) || 0 })}
                          className="h-8 w-20 text-sm"
                          aria-label={tr('Quantity')}
                        />
                        <select
                          value={it.unit}
                          onChange={(e) => update(idx, { unit: e.target.value as PantryUnit })}
                          className="h-8 rounded-md border border-input bg-background px-2 text-sm"
                          aria-label={tr('Unit')}
                        >
                          {PANTRY_UNITS.map((u) => (
                            <option key={u} value={u}>
                              {trn(u)}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => update(idx, { staple: !it.staple })}
                      className="text-xs text-primary hover:underline"
                    >
                      {it.staple ? tr('track amount') : tr('staple?')}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="space-y-2 text-sm">
                {onListCount > 0 && (
                  <label className="flex items-center gap-2">
                    <Checkbox checked={tickList} onCheckedChange={(v) => setTickList(!!v)} />
                    {tr('Tick {0} of these off my shopping list', [onListCount])}
                  </label>
                )}
                {result.total != null && (
                  <label className="flex items-center gap-2">
                    <Checkbox checked={addSpend} onCheckedChange={(v) => setAddSpend(!!v)} />
                    {tr('Record')} {result.total.toFixed(2)} {tr('in my budget as grocery spending')}
                  </label>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {tr('{0} of {1} scans used this month.', [result.used, result.limit])}
              </p>
            </div>
          )}

          <DialogFooter>
            {step === 'review' ? (
              <>
                <Button variant="ghost" onClick={() => setStep('pick')} disabled={saving}>
                  <RotateCcw className="mr-2 h-4 w-4" /> {tr('Scan another')}
                </Button>
                <Button onClick={save} disabled={saving || keptCount === 0}>
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                  {tr('Add {0} to pantry', [keptCount])}
                </Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={step === 'reading'}>
                {tr('Close')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <UpgradeDialog
        open={upgradeOpen}
        onOpenChange={setUpgradeOpen}
        title={tr('Scan receipts with Firdam Family')}
        description={tr('Firdam Family reads your receipts and puts the food in your pantry, up to 30 a month. On the free plan, add food with quick add.')}
      />
    </>
  );
}
