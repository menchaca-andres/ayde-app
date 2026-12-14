import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { CLAVE_BIENVENIDA_VISTA, leerAlmacenLocal } from './almacen-local';
import { ServicioAutenticacion } from './servicio-autenticacion';

export const guardiaRequiereSesion: CanActivateFn = async () => {
  const servicioAutenticacion = inject(ServicioAutenticacion);
  const enrutador = inject(Router);

  await servicioAutenticacion.asegurarInicializacion();
  if (servicioAutenticacion.estaAutenticado()) {
    return true;
  }

  return enrutador.createUrlTree(['/acceso']);
};

export const guardiaSoloInvitado: CanActivateFn = async () => {
  const servicioAutenticacion = inject(ServicioAutenticacion);
  const enrutador = inject(Router);

  await servicioAutenticacion.asegurarInicializacion();
  if (!servicioAutenticacion.estaAutenticado()) {
    return true;
  }

  return enrutador.createUrlTree(['/']);
};

export const guardiaPrimeraBienvenida: CanActivateFn = () => {
  if (leerAlmacenLocal(CLAVE_BIENVENIDA_VISTA) === '1') {
    return true;
  }

  return inject(Router).createUrlTree(['/bienvenida']);
};
