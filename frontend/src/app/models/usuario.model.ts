export interface Usuario {
  id: number;
  nome: string;
  email: string;
  ativo?: boolean;
}

export interface UsuarioRequest {
  nome: string;
  email: string;
  senha: string;
}

export interface AtivarContaRequest {
  ativo: boolean;
}
