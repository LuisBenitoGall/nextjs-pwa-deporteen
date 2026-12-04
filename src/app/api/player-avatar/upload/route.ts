import { NextResponse } from 'next/server';
import { getServerUser } from '@/lib/supabase/server';
import { MAX_AVATAR_UPLOAD_BYTES } from '@/lib/avatarLimits';
import { getSupabaseAdmin } from '@/lib/supabase/admin';

const BUCKET = 'match-media';
const SIGNED_URL_EXPIRY = 315_360_000;

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const { user } = await getServerUser();
  if (!user) {
    return NextResponse.json({ error: 'No autenticado.', code: 'UNAUTHORIZED' }, { status: 401 });
  }

  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: 'Payload inválido', code: 'INVALID_PAYLOAD' }, { status: 400 });
  }
  const file = form.get('file');
  const playerId = String(form.get('playerId') || '');
  const seasonId = String(form.get('seasonId') || '');

  if (!(file instanceof File) || file.size === 0 || !playerId || !seasonId) {
    return NextResponse.json({ error: 'Payload inválido', code: 'INVALID_PAYLOAD' }, { status: 400 });
  }

  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'avatar_formato_invalido', code: 'INVALID_FORMAT' }, { status: 422 });
  }

  if (file.size > MAX_AVATAR_UPLOAD_BYTES) {
    return NextResponse.json({ error: 'Archivo demasiado grande', code: 'FILE_TOO_LARGE', maxBytes: MAX_AVATAR_UPLOAD_BYTES }, { status: 422 });
  }

  const admin = getSupabaseAdmin();
  const { data: ownedPlayer } = await admin
    .from('players')
    .select('id')
    .eq('id', playerId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!ownedPlayer) {
    return NextResponse.json({ error: 'No autorizado', code: 'FORBIDDEN' }, { status: 403 });
  }

  const { data: season, error: seasonErr } = await admin.from('seasons').select('id').eq('id', seasonId).maybeSingle();
  if (seasonErr) {
    return NextResponse.json({ error: 'No se pudo verificar la temporada', code: 'SEASON_LOOKUP_FAILED' }, { status: 500 });
  }
  if (!season) {
    return NextResponse.json({ error: 'Temporada no encontrada', code: 'SEASON_NOT_FOUND' }, { status: 404 });
  }

  // La extensión del archivo original no cambia la ubicación del avatar de la temporada.
  const storagePath = `${user.id}/avatars/${ownedPlayer.id}/${season.id}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: upErr } = await admin.storage.from(BUCKET).upload(storagePath, buffer, {
    upsert: true,
    contentType: file.type,
  });
  if (upErr) {
    return NextResponse.json({ error: upErr.message, code: 'UPLOAD_FAILED' }, { status: 500 });
  }

  const { data: signed, error: signErr } = await admin.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_EXPIRY);
  if (signErr || !signed?.signedUrl) {
    return NextResponse.json({ error: signErr?.message || 'SIGN_FAILED', code: 'SIGN_FAILED' }, { status: 500 });
  }

  return NextResponse.json({ signedUrl: signed.signedUrl, path: storagePath });
}
