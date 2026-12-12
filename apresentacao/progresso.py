"""Mostra o progresso do render 3D: % pronto, quadros feitos/faltando e previsão de término."""
import datetime as dt
import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RENDER = AQUI / 'build' / 'render'
sys.path.insert(0, str(AQUI))


def main():
    from cenas3d import cenas
    total, feitos, tempos = 0, 0, []
    por_cena = []
    for nome, spec in cenas().items():
        n = spec['frames']
        arqs = sorted((RENDER / nome).glob('f_*.png'))
        ok = [a for a in arqs if a.stat().st_size > 1000]      # ignora marcadores vazios em andamento
        total += n
        feitos += len(ok)
        tempos += [a.stat().st_mtime for a in ok]
        por_cena.append(f'{nome} {len(ok)}/{n}')
    tempos.sort()
    falta = total - feitos
    pct = 100 * feitos / total
    msg = f'{pct:.0f}% pronto: {feitos} quadros feitos, {falta} faltando'
    if len(tempos) > 10:
        janela = tempos[-60:]
        ritmo = (janela[-1] - janela[0]) / max(1, len(janela) - 1)
        fim = dt.datetime.now() + dt.timedelta(seconds=ritmo * falta)
        msg += f' | {ritmo:.1f} s/quadro | previsão de término ~{fim:%H:%M} UTC ({ritmo * falta / 60:.0f} min)'
    print(msg)
    print('  ' + ' | '.join(por_cena))


if __name__ == '__main__':
    main()
