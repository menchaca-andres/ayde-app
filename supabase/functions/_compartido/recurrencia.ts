/**
 * Calcula la siguiente ocurrencia UTC de una regla RRULE basica
 * preservando la hora local de pared en la zona horaria IANA del destinatario.
 */

type FrecuenciaSoportada = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

interface ReglaRecurrencia {
  readonly frecuencia: FrecuenciaSoportada;
  readonly intervalo: number;
}

interface PartesLocales {
  readonly anio: number;
  readonly mes: number;
  readonly dia: number;
  readonly hora: number;
  readonly minuto: number;
  readonly segundo: number;
}

function analizarRegla(rrule: string): ReglaRecurrencia | null {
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
  const intervalo = Number.isInteger(intervaloCrudo) && intervaloCrudo >= 1 && intervaloCrudo <= 365
    ? intervaloCrudo
    : 1;

  return { frecuencia, intervalo };
}

function extraerPartesEnZona(fecha: Date, zonaHoraria: string): PartesLocales {
  const formateador = new Intl.DateTimeFormat('en-CA', {
    timeZone: zonaHoraria,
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

function diasEnMes(anio: number, mesBaseUno: number): number {
  return new Date(Date.UTC(anio, mesBaseUno, 0)).getUTCDate();
}

function convertirLocalAUtc(objetivo: PartesLocales, zonaHoraria: string): Date {
  let estimadoMs = Date.UTC(
    objetivo.anio,
    objetivo.mes - 1,
    objetivo.dia,
    objetivo.hora,
    objetivo.minuto,
    objetivo.segundo,
  );

  // Dos iteraciones convergen exactamente incluso en transiciones de horario de verano (DST).
  for (let i = 0; i < 2; i++) {
    const observado = extraerPartesEnZona(new Date(estimadoMs), zonaHoraria);
    const observadoComoUtc = Date.UTC(
      observado.anio,
      observado.mes - 1,
      observado.dia,
      observado.hora,
      observado.minuto,
      observado.segundo,
    );
    const deseadoComoUtc = Date.UTC(
      objetivo.anio,
      objetivo.mes - 1,
      objetivo.dia,
      objetivo.hora,
      objetivo.minuto,
      objetivo.segundo,
    );
    estimadoMs += deseadoComoUtc - observadoComoUtc;
  }

  return new Date(estimadoMs);
}

function sumarReglaEnCalendario(base: PartesLocales, regla: ReglaRecurrencia): PartesLocales {
  if (regla.frecuencia === 'DAILY' || regla.frecuencia === 'WEEKLY') {
    const dias = regla.frecuencia === 'WEEKLY' ? regla.intervalo * 7 : regla.intervalo;
    const fechaCalendario = new Date(Date.UTC(base.anio, base.mes - 1, base.dia + dias));
    return {
      ...base,
      anio: fechaCalendario.getUTCFullYear(),
      mes: fechaCalendario.getUTCMonth() + 1,
      dia: fechaCalendario.getUTCDate(),
    };
  }

  if (regla.frecuencia === 'MONTHLY') {
    const mesesTotales = (base.anio * 12 + (base.mes - 1)) + regla.intervalo;
    const nuevoAnio = Math.floor(mesesTotales / 12);
    const nuevoMes = (mesesTotales % 12) + 1;
    const nuevoDia = Math.min(base.dia, diasEnMes(nuevoAnio, nuevoMes));
    return { ...base, anio: nuevoAnio, mes: nuevoMes, dia: nuevoDia };
  }

  const nuevoAnio = base.anio + regla.intervalo;
  const nuevoDia = Math.min(base.dia, diasEnMes(nuevoAnio, base.mes));
  return { ...base, anio: nuevoAnio, dia: nuevoDia };
}

export function calcularSiguienteOcurrencia(
  programadoEnIso: string,
  rrule: string,
  zonaHoraria = 'UTC',
  ahora: Date = new Date(),
): string | null {
  const regla = analizarRegla(rrule);
  if (!regla) {
    return null;
  }

  const fechaBase = new Date(programadoEnIso);
  if (Number.isNaN(fechaBase.getTime())) {
    return null;
  }

  let zonaSegura = zonaHoraria;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: zonaSegura }).format(fechaBase);
  } catch {
    zonaSegura = 'UTC';
  }

  let cursorPartes = extraerPartesEnZona(fechaBase, zonaSegura);
  let siguienteUtc = fechaBase;
  let guardas = 0;

  while (siguienteUtc.getTime() <= ahora.getTime() && guardas < 1000) {
    cursorPartes = sumarReglaEnCalendario(cursorPartes, regla);
    siguienteUtc = convertirLocalAUtc(cursorPartes, zonaSegura);
    guardas += 1;
  }

  return siguienteUtc.toISOString();
}
