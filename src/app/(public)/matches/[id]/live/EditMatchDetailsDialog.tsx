import { useState, type FormEvent } from 'react';
import { Pencil } from 'lucide-react';
import Input from '@/components/Input';
import Submit from '@/components/Submit';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useT } from '@/i18n/I18nProvider';
import type { LiveMatchRow } from '@/lib/matches/loadLiveMatchInitialData';
import { dateAtInputToIso } from '@/lib/matches/parseDateAtInput';

type MatchDetails = Pick<LiveMatchRow, 'date_at' | 'place' | 'rival_team_name'>;

function isoToLocal(iso: string) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const pad = (part: number) => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function EditMatchDetailsDialog({
    matchId,
    details,
    initialOpen,
    onSaved,
}: {
    matchId: string;
    details: MatchDetails;
    initialOpen: boolean;
    onSaved: (details: MatchDetails) => void;
}) {
    const t = useT();
    const [open, setOpen] = useState(initialOpen);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const dateLocal = isoToLocal(details.date_at);
    const title = t('partido_editar_datos');

    function changeOpen(nextOpen: boolean) {
        if (saving) return;
        setError(null);
        setOpen(nextOpen);
    }

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (saving) return;

        const formData = new FormData(event.currentTarget);
        const dateInput = String(formData.get('date_at') ?? '');
        const dateAt = dateInput && dateInput === dateLocal ? details.date_at : dateAtInputToIso(dateInput);
        if (!dateAt) {
            setError(t('fecha_invalida'));
            return;
        }

        const changes: MatchDetails = {
            date_at: dateAt,
            place: String(formData.get('place') ?? '').trim() || null,
            rival_team_name: String(formData.get('rival_team_name') ?? '').trim() || null,
        };
        setError(null);
        setSaving(true);
        try {
            const response = await fetch(`/api/matches/${matchId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(changes),
            });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                setError(body?.error || t('error_generico'));
                return;
            }

            onSaved(changes);
            setOpen(false);
        } catch {
            setError(t('error_generico'));
        } finally {
            setSaving(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={changeOpen}>
            <DialogTrigger asChild>
                <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-green-800/30 bg-white px-3 font-semibold text-green-950 transition hover:bg-green-50">
                    <Pencil size={16} aria-hidden="true" />
                    {title}
                </button>
            </DialogTrigger>
            <DialogContent aria-describedby={undefined} className="max-h-[90dvh] w-11/12 overflow-y-auto rounded-2xl bg-white p-5 sm:p-6">
                <DialogTitle className="pr-7 text-green-950">{title}</DialogTitle>
                <form onSubmit={save} aria-busy={saving}>
                    <Input id="match-detail-date" name="date_at" label={t('fecha')} type="datetime-local" defaultValue={dateLocal} className="min-w-0" required disabled={saving} />
                    <Input id="match-detail-place" name="place" label={t('lugar')} defaultValue={details.place ?? ''} disabled={saving} />
                    <Input id="match-detail-rival" name="rival_team_name" label={t('equipo_rival')} defaultValue={details.rival_team_name ?? ''} disabled={saving} />
                    {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
                    <div className="grid grid-cols-2 gap-3">
                        <button type="button" onClick={() => changeOpen(false)} disabled={saving} className="min-h-11 rounded-xl border border-green-800/30 px-3 font-semibold text-green-950 hover:bg-green-50 disabled:opacity-60">
                            {t('cancelar')}
                        </button>
                        <Submit text={t('guardar')} loadingText={t('guardando')} loading={saving} />
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
