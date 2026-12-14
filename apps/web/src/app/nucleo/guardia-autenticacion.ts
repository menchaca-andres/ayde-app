import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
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
