import '@angular/compiler';
import { describe, it, expect, vi } from 'vitest';
import { Injector, createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { of, throwError } from 'rxjs';
import { RegistroOficialPocResponse } from '../models/azreal.model';
import { RegistroPocService } from '../services/registro-poc.service';
import { VerificarPocComponent } from './verificar-poc.component';

function createComponent(paramCodigo: string | null, verificarSpy: ReturnType<typeof vi.fn>) {
  const fakeRoute = {
    snapshot: {
      paramMap: {
        get: vi.fn(() => paramCodigo)
      }
    }
  } as unknown as ActivatedRoute;

  const injector = createEnvironmentInjector(
    [
      { provide: ActivatedRoute, useValue: fakeRoute },
      { provide: RegistroPocService, useValue: { verificarPorCodigo: verificarSpy } }
    ],
    Injector.NULL
  );

  return runInInjectionContext(injector, () => new VerificarPocComponent());
}

describe('VerificarPocComponent', () => {
  const sampleRegistro: RegistroOficialPocResponse = {
    id: 'reg-1',
    codigoVerificador: 'AZR-2026-0001',
    hashConteudo: 'sha256-abc',
    startupId: 's-1',
    startupNome: 'TechPulse',
    ambienteId: 'amb-1',
    ambienteNome: 'Nova Era',
    desafioTitulo: 'Reduzir filas',
    avaliacaoMetrica: 'ATENDEU_TOTALMENTE',
    confirmacaoExecucao: true,
    observacaoAmbiente: 'Excelente resultado',
    emitidoEm: '2026-05-10T12:00:00Z'
  };

  it('should auto-verify when codigo route param is present', () => {
    const verificarSpy = vi.fn(() => of(sampleRegistro));
    const comp = createComponent(' AZR-2026-0001 ', verificarSpy);

    comp.ngOnInit();

    expect(verificarSpy).toHaveBeenCalledWith('AZR-2026-0001');
    expect(comp['registro']()).toEqual(sampleRegistro);
    expect(comp['consultado']()).toBe(true);
    expect(comp['loading']()).toBe(false);
    expect(comp['erro']()).toBeNull();
  });

  it('should not auto-verify when codigo param is absent and validate empty input', () => {
    const verificarSpy = vi.fn();
    const comp = createComponent(null, verificarSpy);

    comp.ngOnInit();
    expect(verificarSpy).not.toHaveBeenCalled();

    comp['codigo'].set('   ');
    comp.verificar();
    expect(verificarSpy).not.toHaveBeenCalled();
    expect(comp['erro']()).toContain('Informe o código verificador');
    expect(comp['registro']()).toBeNull();
    expect(comp['consultado']()).toBe(true);
  });

  it('should handle verification error gracefully', () => {
    const verificarSpy = vi.fn(() => throwError(() => new Error('Not found')));
    const comp = createComponent(null, verificarSpy);

    comp['codigo'].set('INVALID-CODE');
    comp.verificar();

    expect(verificarSpy).toHaveBeenCalledWith('INVALID-CODE');
    expect(comp['registro']()).toBeNull();
    expect(comp['erro']()).toContain('Registro não encontrado');
    expect(comp['consultado']()).toBe(true);
    expect(comp['loading']()).toBe(false);
  });

  it('should format avaliacao and dates properly', () => {
    const comp = createComponent(null, vi.fn());

    expect(comp.formatAvaliacao('ATENDEU_TOTALMENTE')).toBe('Atendeu totalmente');
    expect(comp.formatAvaliacao('ATENDEU_PARCIALMENTE')).toBe('Atendeu parcialmente');
    expect(comp.formatAvaliacao('NAO_ATINGIU_METRICA')).toBe('Não atingiu métrica');
    expect(comp.formatAvaliacao(undefined)).toBe('-');

    expect(comp.formatData(undefined)).toBe('-');
    expect(comp.formatData('invalid-date')).toBe('invalid-date');
    expect(comp.formatData('2026-05-10T12:00:00Z')).toMatch(/\d{2}\/\d{2}\/\d{4}/);
  });
});
