export interface Perfil {
  readonly id: string;
  readonly relacionId: string;
  readonly nombreVisible: string;
  readonly zonaHoraria: string;
  readonly avatarRecursoId: string | null;
  readonly fechaNacimiento: string | null;
}
