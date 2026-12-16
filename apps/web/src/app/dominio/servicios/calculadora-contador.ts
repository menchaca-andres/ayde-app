import type { ModoConteo } from '@ayde/contratos';
import type { Hito } from '../entidades/hito';
import type { ResumenContador } from '../entidades/resumen-contador';

const MILISEGUNDOS_POR_DIA = 86_400_000;

interface PartesFecha {
  readonly anio: number;
  readonly mes: number;
  readonly dia: number;
}

function descomponerFechaIso(fechaIso: string): PartesFecha {
  const [anioTexto, mesTexto, diaTexto] = fechaIso.split('-');
  return {
    anio: Number(anioTexto),
    mes: Number(mesTexto),
    dia: Number(diaTexto),
  };
}

function aUtcMediodia(partes: PartesFecha): number {
  return Date.UTC(partes.anio, partes.mes - 1, partes.dia);
}

function diasEnMes(anio: number, mesBaseUno: number): number {
  return new Date(Date.UTC(anio, mesBaseUno, 0)).getUTCDate();
}

export function obtenerFechaLocalIso(fecha: Date, zonaHoraria: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: zonaHoraria,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(fecha);
  } catch {
    return fecha.toISOString().slice(0, 10);
  }
}

export interface ParametrosCalculoContador {
  readonly relacionId: string;
  readonly fechaInicio: string;
  readonly fechaActualLocal: string;
  readonly zonaHoraria: string;
  readonly modoConteo: ModoConteo;
  readonly hitos: readonly Hito[];
}

export function calcularContadorRelacion(params: ParametrosCalculoContador): ResumenContador {
  const inicio = descomponerFechaIso(params.fechaInicio);
  const actual = descomponerFechaIso(params.fechaActualLocal);
  const diferenciaDias = Math.round(
    (aUtcMediodia(actual) - aUtcMediodia(inicio)) / MILISEGUNDOS_POR_DIA,
  );

  let diasTotales = 0;
  let anios = 0;
  let meses = 0;
  let diasRestantes = 0;

  if (diferenciaDias >= 0) {
    diasTotales = params.modoConteo === 'dia_1' ? diferenciaDias + 1 : diferenciaDias;

    anios = actual.anio - inicio.anio;
    meses = actual.mes - inicio.mes;
    diasRestantes = actual.dia - inicio.dia;

    if (diasRestantes < 0) {
      meses -= 1;
      const mesAnterior = actual.mes === 1 ? 12 : actual.mes - 1;
      const anioMesAnterior = actual.mes === 1 ? actual.anio - 1 : actual.anio;
      diasRestantes += diasEnMes(anioMesAnterior, mesAnterior);
    }

    if (meses < 0) {
      anios -= 1;
      meses += 12;
    }
  }

  const hitosConUmbral = params.hitos
    .filter((hito): hito is Hito & { umbralDias: number } => hito.umbralDias !== null)
    .sort((a, b) => a.umbralDias - b.umbralDias);

  const siguiente = hitosConUmbral.find((hito) => hito.umbralDias > diasTotales);
  const proximoHitoDias = siguiente ? siguiente.umbralDias : (Math.floor(diasTotales / 100) + 1) * 100;
  const proximoHitoTitulo = siguiente ? siguiente.titulo : `${proximoHitoDias} días juntos`;

  const anterior = [...hitosConUmbral].reverse().find((hito) => hito.umbralDias <= diasTotales);
  const umbralAnterior = anterior ? anterior.umbralDias : 0;

  const porcentajeProgreso =
    proximoHitoDias <= umbralAnterior
      ? 100
      : Math.round(
          Math.min(
            100,
            Math.max(0, ((diasTotales - umbralAnterior) / (proximoHitoDias - umbralAnterior)) * 100),
          ) * 10,
        ) / 10;

  return {
    relacionId: params.relacionId,
    fechaInicio: params.fechaInicio,
    fechaActualLocal: params.fechaActualLocal,
    zonaHoraria: params.zonaHoraria,
    modoConteo: params.modoConteo,
    diasTotales,
    anios,
    meses,
    diasRestantes,
    proximoHitoDias,
    proximoHitoTitulo,
    porcentajeProgreso,
  };
}
