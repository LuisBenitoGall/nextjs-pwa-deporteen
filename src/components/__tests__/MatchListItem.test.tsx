import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import MatchListItem from '../MatchListItem';

function renderItem(scores: [number | null, number | null], home = true) {
  return render(
    <MatchListItem
      href="/matches/1"
      title="Rival"
      details={[]}
      home={home}
      scores={scores}
    />
  );
}

describe('MatchListItem', () => {
  it('muestra el trofeo de victoria cuando los puntos propios son mayores', () => {
    renderItem([90, 80]);
    expect(screen.getByText('90 – 80')).toBeInTheDocument();
    const icon = screen.getByRole('img', { name: 'Victoria' });
    expect(icon).toHaveClass('bg-green-100', 'size-5');
    expect(icon.querySelector('svg')).toHaveClass('size-3');
  });

  it('muestra la flecha de derrota cuando los puntos propios son menores', () => {
    renderItem([70, 80]);
    const icon = screen.getByRole('img', { name: 'Derrota' });
    expect(icon).toHaveClass('bg-rose-100', 'size-5');
  });

  it('muestra el empate también en 0–0', () => {
    renderItem([0, 0]);
    expect(screen.getByText('0 – 0')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Empate' })).toHaveClass('bg-amber-100', 'size-5');
  });

  it('no pinta icono si falta un marcador', () => {
    renderItem([null, 3]);
    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('un visitante que gana deja sus puntos a la derecha y sigue en victoria', () => {
    renderItem([10, 8], false);
    expect(screen.getByText('8 – 10')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Victoria' })).toBeInTheDocument();
  });
});
