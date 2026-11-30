import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  PageResponse,
  StartupRequest,
  StartupResponse,
  StartupUpdateRequest
} from '../models/azreal.model';

@Injectable({ providedIn: 'root' })
export class StartupService {
  private readonly http = inject(HttpClient);

  listar(): Observable<StartupResponse[]> {
    return this.http.get<StartupResponse[]>('/startups');
  }

  listarPaginado(page = 0, size = 10): Observable<PageResponse<StartupResponse>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<StartupResponse>>('/startups/paginado', { params });
  }

  buscar(id: string): Observable<StartupResponse> {
    return this.http.get<StartupResponse>(`/startups/${id}`);
  }

  criar(payload: StartupRequest): Observable<StartupResponse> {
    return this.http.post<StartupResponse>('/startups', payload);
  }

  atualizar(id: string, payload: StartupUpdateRequest): Observable<StartupResponse> {
    return this.http.put<StartupResponse>(`/startups/${id}`, payload);
  }
}
