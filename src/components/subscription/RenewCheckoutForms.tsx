'use client';

import { useMemo, useState } from 'react';
import Submit from '@/components/Submit';
import StripeCheckoutButton from '@/components/subscription/StripeCheckoutButton';

export type RenewPlanOption = {
  id: string;
  name: string;
  days: number;
  amount_cents: number;
};

export type RenewPlayerOption = {
  id: string;
  display: string;
};

type MultiProps = {
  plans: RenewPlanOption[];
  players: RenewPlayerOption[];
  maxSeats: number;
  labels: {
    choosePlan: string;
    players: string;
    continue: string;
    sending: string;
    player: string;
    lifetime: string;
    duration: string;
    days: string;
    years: string;
    perYear: string;
  };
};

export function RenewMultiCheckoutForm({ plans, players, maxSeats, labels }: MultiProps) {
  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id ?? '');
  const [selectedPlayers, setSelectedPlayers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const togglePlayer = (id: string) => {
    setSelectedPlayers((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= maxSeats) return prev;
      return [...prev, id];
    });
  };

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!selectedPlanId) {
      setError('Selecciona un plan');
      return;
    }
    if (!selectedPlayers.length) {
      setError('Selecciona al menos un deportista');
      return;
    }
    try {
      const res = await fetch('/api/billing/renew', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: selectedPlanId, playerIds: selectedPlayers }),
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        setError(data.error ?? 'No se pudo iniciar la renovación');
        return;
      }
      if (data.url) window.location.href = data.url;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error de red');
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset className="deporteen-surface">
        <legend className="sr-only">{labels.players}</legend>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-green-950">
          <span>{labels.players}</span>
          <span className="rounded-full bg-green-100 px-3 py-1 tabular-nums" aria-live="polite">{selectedPlayers.length} / {maxSeats}</span>
        </div>
        {players.length === 0 ? (
          <p className="text-sm text-gray-500">—</p>
        ) : (
          <ul className="space-y-2">
            {players.map(p => (
              <li key={p.id}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-green-950/10 px-3 py-2 text-sm font-semibold text-green-950 hover:bg-green-50">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-green-800"
                    checked={selectedPlayers.includes(p.id)}
                    onChange={() => togglePlayer(p.id)}
                  />
                  <span className="min-w-0 break-words">{p.display}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-green-950">{labels.choosePlan}</legend>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <label
              key={p.id}
              className="min-w-0 cursor-pointer rounded-2xl border border-green-800 bg-white p-4 transition hover:bg-green-50 has-[:checked]:bg-green-50 has-[:checked]:ring-1 has-[:checked]:ring-green-800"
            >
              <input
                type="radio"
                name="planId"
                value={p.id}
                className="mr-2 align-middle accent-green-800"
                checked={selectedPlanId === p.id}
                onChange={() => setSelectedPlanId(p.id)}
                required
              />
              <span className="break-words text-sm font-semibold text-green-950">{p.name}</span>
              <div className="mt-2 text-2xl font-extrabold tabular-nums text-green-950">
                {(p.amount_cents / 100).toFixed(2)}€
                <span className="text-xs ml-2 font-normal text-gray-600">x {labels.player}</span>
              </div>
            </label>
          ))}
        </div>
      </fieldset>

      <Submit text={labels.continue} loadingText={labels.sending} />
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
    </form>
  );
}

type SinglePlanCardProps = {
  plan: RenewPlanOption;
  labels: {
    continue: string;
    sending: string;
    player: string;
  };
};

export function RenewSinglePlanCard({ plan, labels }: SinglePlanCardProps) {
  const total = useMemo(() => (plan.amount_cents / 100).toFixed(2), [plan.amount_cents]);
  return (
    <div className="flex h-full min-w-0 flex-col rounded-2xl border border-green-800 bg-white p-4">
      <div className="break-words text-sm font-semibold text-green-950">{plan.name}</div>
      <div className="mt-2 text-3xl font-extrabold tabular-nums text-green-950">
        {total}€
        <span className="text-sm ml-2 font-normal text-gray-600">x {labels.player}</span>
      </div>
      <div className="mt-auto pt-4">
        <StripeCheckoutButton
          planId={plan.id}
          units={1}
          label={labels.continue}
          loadingLabel={labels.sending}
        />
      </div>
    </div>
  );
}
