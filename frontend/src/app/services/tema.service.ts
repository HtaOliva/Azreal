import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { TemaRequest, TemaResponse } from '../models/azreal.model';

@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly http = inject(HttpClient);

  listarAtivos(): Observable<TemaResponse[]> {
    return this.http.get<TemaResponse[]>('/temas');
  }

  listarTodos(): Observable<TemaResponse[]> {
    return this.http.get<TemaResponse[]>('/temas/todos');
  }

  criar(payload: TemaRequest): Observable<TemaResponse> {
    return this.http.post<TemaResponse>('/temas', payload);
  }

  atualizar(id: string, payload: TemaRequest): Observable<TemaResponse> {
    return this.http.put<TemaResponse>(`/temas/${id}`, payload);
  }

  alterarAtivo(id: string, ativo: boolean): Observable<TemaResponse> {
    return this.http.put<TemaResponse>(`/temas/${id}/ativo`, { ativo });
  }
}
