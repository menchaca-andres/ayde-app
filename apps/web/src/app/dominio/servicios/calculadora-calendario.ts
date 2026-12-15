import type {
  EventoCalendario,
  OcurrenciaCalendario,
} from '../entidades/evento-calendario';

type FrecuenciaRrule = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

interface ReglaRrule {
  readonly frecuencia: FrecuenciaRrule;
  readonly intervalo: number;
}

interface PartesCalendario {
  readonly anio: number;
  readonly mes: number;
  readonly dia: number;
  readonly hora: number;
  readonly minuto: number;
  readonly segundo: number;
}

export interface CeldaDiaMes {
  readonly clave: string;
  readonly fechaIso: string;
  readonly numero: number;
  readonly perteneceMesActual: boolean;
  readonly esHoy: boolean;
  readonly ocurrencias: readonly OcurrenciaCalendario[];
}

export interface DiaSemanaCalendario {
  readonly fechaIso: string;
  readonly nombreCorto: string;
  readonly numero: number;
  readonly esHoy: boolean;
  readonly ocurrencias: readonly OcurrenciaCalendario[];
}

function pad2(valor: number): string {
  return String(valor).padStart(2, '0');
}

export function formatearFechaIso(anio: number, mesBaseUno: number, dia: number): string {
  return `${String(anio).padStart(4, '0')}-${pad2(mesBaseUno)}-${pad2(dia)}`;
}

export function analizarFechaPura(fechaIso: string): { anio: number; mes: number; dia: number } | null {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaIso.trim());
  if (!coincidencia) {
    return null;
  }
  const anio = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  if (!anio || mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    return null;
  }
  return { anio, mes, dia };
}

function diasEnMes(anio: number, mesBaseUno: number): number {
  return new Date(Date.UTC(anio, mesBaseUno, 0)).getUTCDate();
}

export function sumarDiasFechaPura(fechaIso: string, deltaDias: number): string {
  const partes = analizarFechaPura(fechaIso);
  if (!partes) {
    return fechaIso;
  }
  const fecha = new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia + deltaDias));
  return formatearFechaIso(
    fecha.getUTCFullYear(),
    fecha.getUTCMonth() + 1,
    fecha.getUTCDate(),
  );
}

export function obtenerZonaHorariaLocal(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function validarZona(zonaHoraria: string): string {
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: zonaHoraria }).format(new Date(0));
    return zonaHoraria;
  } catch {
    return 'UTC';
  }
}

function extraerPartesEnZona(fecha: Date, zonaHoraria: string): PartesCalendario {
  const zonaSegura = validarZona(zonaHoraria);
  const formateador = new Intl.DateTimeFormat('en-CA', {
    timeZone: zonaSegura,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const mapa = new Map<string, number>();
  for (const parte of formateador.formatToParts(fecha)) {
    if (parte.type !== 'literal') {
      mapa.set(parte.type, Number(parte.value));
    }
  }

  return {
    anio: mapa.get('year') ?? fecha.getUTCFullYear(),
    mes: mapa.get('month') ?? fecha.getUTCMonth() + 1,
    dia: mapa.get('day') ?? fecha.getUTCDate(),
    hora: mapa.get('hour') ?? fecha.getUTCHours(),
    minuto: mapa.get('minute') ?? fecha.getUTCMinutes(),
    segundo: mapa.get('second') ?? fecha.getUTCSeconds(),
  };
}

export function convertirPartesLocalesAUtc(
  partes: PartesCalendario,
  zonaHoraria: string,
): Date {
  const zonaSegura = validarZona(zonaHoraria);
  let estimadoMs = Date.UTC(
    partes.anio,
    partes.mes - 1,
    partes.dia,
    partes.hora,
    partes.minuto,
    partes.segundo,
  );

  for (let i = 0; i < 2; i++) {
    const observado = extraerPartesEnZona(new Date(estimadoMs), zonaSegura);
    const observadoUtc = Date.UTC(
      observado.anio,
      observado.mes - 1,
      observado.dia,
      observado.hora,
      observado.minuto,
      observado.segundo,
    );
    const deseadoUtc = Date.UTC(
      partes.anio,
      partes.mes - 1,
      partes.dia,
      partes.hora,
      partes.minuto,
      partes.segundo,
    );
    estimadoMs += deseadoUtc - observadoUtc;
  }

  return new Date(estimadoMs);
}

export function obtenerFechaIsoEnZona(fecha: Date, zonaHoraria: string): string {
  const partes = extraerPartesEnZona(fecha, zonaHoraria);
  return formatearFechaIso(partes.anio, partes.mes, partes.dia);
}

export function analizarRruleBasica(rrule: string | null | undefined): ReglaRrule | null {
  if (!rrule) {
    return null;
  }
  const limpia = rrule.trim().replace(/^RRULE:/i, '');
  if (!limpia) {
    return null;
  }

  const pares = new Map<string, string>();
  for (const segmento of limpia.split(';')) {
    const [clave, valor] = segmento.split('=');
    if (clave && valor) {
      pares.set(clave.trim().toUpperCase(), valor.trim().toUpperCase());
    }
  }

  const frecuencia = pares.get('FREQ');
  if (
    frecuencia !== 'DAILY' &&
    frecuencia !== 'WEEKLY' &&
    frecuencia !== 'MONTHLY' &&
    frecuencia !== 'YEARLY'
  ) {
    return null;
  }

  const intervaloCrudo = Number(pares.get('INTERVAL') ?? '1');
  const intervalo =
    Number.isInteger(intervaloCrudo) && intervaloCrudo >= 1 && intervaloCrudo <= 365
      ? intervaloCrudo
      : 1;

  return { frecuencia, intervalo };
}

function avanzarPartesPorRegla(
  origen: PartesCalendario,
  regla: ReglaRrule,
  paso: number,
): PartesCalendario {
  if (regla.frecuencia === 'DAILY' || regla.frecuencia === 'WEEKLY') {
    const dias = (regla.frecuencia === 'WEEKLY' ? 7 : 1) * regla.intervalo * paso;
    const d = new Date(Date.UTC(origen.anio, origen.mes - 1, origen.dia + dias));
    return {
      ...origen,
      anio: d.getUTCFullYear(),
      mes: d.getUTCMonth() + 1,
      dia: d.getUTCDate(),
    };
  }

  if (regla.frecuencia === 'MONTHLY') {
    const mesesTotales = origen.anio * 12 + (origen.mes - 1) + regla.intervalo * paso;
    const anio = Math.floor(mesesTotales / 12);
    const mes = (mesesTotales % 12) + 1;
    const dia = Math.min(origen.dia, diasEnMes(anio, mes));
    return { ...origen, anio, mes, dia };
  }

  const anio = origen.anio + regla.intervalo * paso;
  const dia = Math.min(origen.dia, diasEnMes(anio, origen.mes));
  return { ...origen, anio, dia };
}

/**
 * Calcula el proximo instante UTC del recordatorio push para un evento.
 * Para eventos de dia completo toma las 09:00 de la zona horaria del evento.
 */
export function calcularProximoRecordatorioUtc(params: {
  todoElDia: boolean;
  fecha: string | null;
  iniciaEn: string | null;
  zonaHoraria: string;
  minutosRecordatorio: number | null;
  rrule: string | null;
  ahora?: Date;
}): string | null {
  if (params.minutosRecordatorio === null || params.minutosRecordatorio === undefined) {
    return null;
  }

  const zona = validarZona(params.zonaHoraria);
  const ahora = params.ahora ?? new Date();
  const desplazamientoMs = params.minutosRecordatorio * 60_000;

  let basePartes: PartesCalendario | null = null;
  if (params.todoElDia && params.fecha) {
    const f = analizarFechaPura(params.fecha);
    if (!f) {
      return null;
    }
    basePartes = { anio: f.anio, mes: f.mes, dia: f.dia, hora: 9, minuto: 0, segundo: 0 };
  } else if (params.iniciaEn) {
    const inicio = new Date(params.iniciaEn);
    if (Number.isNaN(inicio.getTime())) {
      return null;
    }
    basePartes = extraerPartesEnZona(inicio, zona);
  }

  if (!basePartes) {
    return null;
  }

  const regla = analizarRruleBasica(params.rrule);
  let ocurrenciaUtc = convertirPartesLocalesAUtc(basePartes, zona);
  let recordatorioUtc = new Date(ocurrenciaUtc.getTime() - desplazamientoMs);

  if (!regla) {
    return recordatorioUtc.toISOString();
  }

  let paso = 0;
  while (recordatorioUtc.getTime() <= ahora.getTime() && paso < 1000) {
    paso += 1;
    const siguientePartes = avanzarPartesPorRegla(basePartes, regla, paso);
    ocurrenciaUtc = convertirPartesLocalesAUtc(siguientePartes, zona);
    recordatorioUtc = new Date(ocurrenciaUtc.getTime() - desplazamientoMs);
  }

  return recordatorioUtc.toISOString();
}

export function expandirEventosEnRango(
  eventos: readonly EventoCalendario[],
  inicioRangoIso: string,
  finRangoIso: string,
  zonaVisualizacion: string = obtenerZonaHorariaLocal(),
): readonly OcurrenciaCalendario[] {
  const resultado: OcurrenciaCalendario[] = [];
  const zonaVista = validarZona(zonaVisualizacion);

  for (const evento of eventos) {
    const regla = analizarRruleBasica(evento.rrule);
    const zonaEvento = validarZona(evento.zonaHoraria || zonaVista);

    let origenPartes: PartesCalendario | null = null;
    let duracionMs = 0;

    if (evento.todoElDia && evento.fecha) {
      const f = analizarFechaPura(evento.fecha);
      if (!f) {
        continue;
      }
      origenPartes = { anio: f.anio, mes: f.mes, dia: f.dia, hora: 0, minuto: 0, segundo: 0 };
    } else if (evento.iniciaEn) {
      const inicio = new Date(evento.iniciaEn);
      if (Number.isNaN(inicio.getTime())) {
        continue;
      }
      origenPartes = extraerPartesEnZona(inicio, zonaEvento);
      if (evento.terminaEn) {
        const fin = new Date(evento.terminaEn);
        if (!Number.isNaN(fin.getTime()) && fin.getTime() > inicio.getTime()) {
          duracionMs = fin.getTime() - inicio.getTime();
        }
      }
    }

    if (!origenPartes) {
      continue;
    }

    if (!regla) {
      const iniciaUtc = evento.todoElDia
        ? null
        : convertirPartesLocalesAUtc(origenPartes, zonaEvento).toISOString();
      const fechaIso = evento.todoElDia
        ? formatearFechaIso(origenPartes.anio, origenPartes.mes, origenPartes.dia)
        : obtenerFechaIsoEnZona(new Date(iniciaUtc!), zonaVista);

      if (fechaIso >= inicioRangoIso && fechaIso <= finRangoIso) {
        resultado.push({
          clave: `${evento.id}:${fechaIso}`,
          evento,
          fechaIso,
          iniciaEnUtc: iniciaUtc,
          terminaEnUtc:
            iniciaUtc && duracionMs > 0
              ? new Date(new Date(iniciaUtc).getTime() + duracionMs).toISOString()
              : null,
          esRecurrente: false,
        });
      }
      continue;
    }

    for (let paso = 0; paso < 1200; paso++) {
      const actual = avanzarPartesPorRegla(origenPartes, regla, paso);
      const fechaEventoIso = formatearFechaIso(actual.anio, actual.mes, actual.dia);

      if (fechaEventoIso > finRangoIso) {
        // Margen de 1 dia por posibles cruces de zona horaria
        if (sumarDiasFechaPura(finRangoIso, 1) < fechaEventoIso) {
          break;
        }
      }

      const iniciaUtc = evento.todoElDia
        ? null
        : convertirPartesLocalesAUtc(actual, zonaEvento).toISOString();
      const fechaVisibleIso = evento.todoElDia
        ? fechaEventoIso
        : obtenerFechaIsoEnZona(new Date(iniciaUtc!), zonaVista);

      if (fechaVisibleIso >= inicioRangoIso && fechaVisibleIso <= finRangoIso) {
        resultado.push({
          clave: `${evento.id}:${fechaVisibleIso}:${paso}`,
          evento,
          fechaIso: fechaVisibleIso,
          iniciaEnUtc: iniciaUtc,
          terminaEnUtc:
            iniciaUtc && duracionMs > 0
              ? new Date(new Date(iniciaUtc).getTime() + duracionMs).toISOString()
              : null,
          esRecurrente: true,
        });
      }
    }
  }

  return resultado.sort((a, b) => {
    if (a.fechaIso !== b.fechaIso) {
      return a.fechaIso.localeCompare(b.fechaIso);
    }
    if (a.evento.todoElDia !== b.evento.todoElDia) {
      return a.evento.todoElDia ? -1 : 1;
    }
    return (a.iniciaEnUtc ?? '').localeCompare(b.iniciaEnUtc ?? '');
  });
}

export function construirCuadriculaMes(
  anio: number,
  mesBaseCero: number,
  hoyIso: string,
  ocurrencias: readonly OcurrenciaCalendario[],
): readonly CeldaDiaMes[] {
  const porFecha = new Map<string, OcurrenciaCalendario[]>();
  for (const oc of ocurrencias) {
    const lista = porFecha.get(oc.fechaIso) ?? [];
    lista.push(oc);
    porFecha.set(oc.fechaIso, lista);
  }

  const primerDiaMes = new Date(Date.UTC(anio, mesBaseCero, 1));
  const indiceLunes = (primerDiaMes.getUTCDay() + 6) % 7;
  const inicioIso = sumarDiasFechaPura(formatearFechaIso(anio, mesBaseCero + 1, 1), -indiceLunes);

  const celdas: CeldaDiaMes[] = [];
  for (let i = 0; i < 42; i++) {
    const fechaIso = sumarDiasFechaPura(inicioIso, i);
    const partes = analizarFechaPura(fechaIso)!;
    celdas.push({
      clave: fechaIso,
      fechaIso,
      numero: partes.dia,
      perteneceMesActual: partes.anio === anio && partes.mes === mesBaseCero + 1,
      esHoy: fechaIso === hoyIso,
      ocurrencias: porFecha.get(fechaIso) ?? [],
    });
  }

  return celdas;
}

export function construirSemanaCalendario(
  fechaAnclaIso: string,
  hoyIso: string,
  ocurrencias: readonly OcurrenciaCalendario[],
): readonly DiaSemanaCalendario[] {
  const partes = analizarFechaPura(fechaAnclaIso) ?? analizarFechaPura(hoyIso)!;
  const anclaUtc = new Date(Date.UTC(partes.anio, partes.mes - 1, partes.dia));
  const desplazamientoLunes = (anclaUtc.getUTCDay() + 6) % 7;
  const lunesIso = sumarDiasFechaPura(fechaAnclaIso, -desplazamientoLunes);

  const porFecha = new Map<string, OcurrenciaCalendario[]>();
  for (const oc of ocurrencias) {
    const lista = porFecha.get(oc.fechaIso) ?? [];
    lista.push(oc);
    porFecha.set(oc.fechaIso, lista);
  }

  const etiquetas = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const dias: DiaSemanaCalendario[] = [];

  for (let i = 0; i < 7; i++) {
    const fechaIso = sumarDiasFechaPura(lunesIso, i);
    const p = analizarFechaPura(fechaIso)!;
    dias.push({
      fechaIso,
      nombreCorto: etiquetas[i] ?? '',
      numero: p.dia,
      esHoy: fechaIso === hoyIso,
      ocurrencias: porFecha.get(fechaIso) ?? [],
    });
  }

  return dias;
}
