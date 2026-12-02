package br.senac.fullstack.config;

import br.senac.fullstack.model.AmbienteValidacao;
import br.senac.fullstack.model.Startup;
import br.senac.fullstack.model.Usuario;
import br.senac.fullstack.repository.AmbienteValidacaoRepository;
import br.senac.fullstack.repository.StartupRepository;
import br.senac.fullstack.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class DatabaseUserDetailsManagerTest {

    @SuppressWarnings("unchecked")
    private <T> ObjectProvider<T> providerOf(T instance) {
        ObjectProvider<T> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(instance);
        return provider;
    }

    @Test
    void shouldPersistAndReloadStartupUserFromDatabaseAfterRestart() {
        UsuarioRepository usuarioRepo = mock(UsuarioRepository.class);
        StartupRepository startupRepo = mock(StartupRepository.class);
        AmbienteValidacaoRepository ambienteRepo = mock(AmbienteValidacaoRepository.class);

        when(usuarioRepo.existsByEmail("startup@azreal.com")).thenReturn(false);
        DatabaseUserDetailsManager writer = new DatabaseUserDetailsManager(
                providerOf(usuarioRepo), providerOf(startupRepo), providerOf(ambienteRepo));

        writer.createUser(User.withUsername("startup@azreal.com")
                .password("$2a$10$hash")
                .roles("STARTUP")
                .build());
        verify(usuarioRepo).save(any(Usuario.class));

        // Simulate restart with fresh manager (empty memory cache)
        Usuario persisted = new Usuario("startup@azreal.com", "startup@azreal.com", "$2a$10$hash");
        persisted.setAtivo(true);
        when(usuarioRepo.findByEmail("startup@azreal.com")).thenReturn(Optional.of(persisted));
        when(usuarioRepo.existsByEmail("startup@azreal.com")).thenReturn(true);
        when(startupRepo.findByEmail("startup@azreal.com")).thenReturn(Optional.of(new Startup()));

        DatabaseUserDetailsManager afterRestart = new DatabaseUserDetailsManager(
                providerOf(usuarioRepo), providerOf(startupRepo), providerOf(ambienteRepo));

        assertTrue(afterRestart.userExists("startup@azreal.com"));
        UserDetails loaded = afterRestart.loadUserByUsername("startup@azreal.com");
        assertEquals("startup@azreal.com", loaded.getUsername());
        assertEquals("$2a$10$hash", loaded.getPassword());
        assertTrue(loaded.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_STARTUP")));
    }

    @Test
    void shouldResolveAmbienteRoleAndThrowWhenNotFound() {
        UsuarioRepository usuarioRepo = mock(UsuarioRepository.class);
        StartupRepository startupRepo = mock(StartupRepository.class);
        AmbienteValidacaoRepository ambienteRepo = mock(AmbienteValidacaoRepository.class);

        Usuario persisted = new Usuario("amb@azreal.com", "amb@azreal.com", "$2a$10$ambhash");
        persisted.setAtivo(true);
        when(usuarioRepo.findByEmail("amb@azreal.com")).thenReturn(Optional.of(persisted));
        when(startupRepo.findByEmail("amb@azreal.com")).thenReturn(Optional.empty());
        when(ambienteRepo.findByEmailContato("amb@azreal.com")).thenReturn(Optional.of(new AmbienteValidacao()));

        DatabaseUserDetailsManager manager = new DatabaseUserDetailsManager(
                providerOf(usuarioRepo), providerOf(startupRepo), providerOf(ambienteRepo));

        UserDetails loaded = manager.loadUserByUsername("amb@azreal.com");
        assertTrue(loaded.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_AMBIENTE_VALIDACAO")));

        manager.deleteUser("amb@azreal.com");
        verify(usuarioRepo).delete(persisted);

        when(usuarioRepo.findByEmail("missing@azreal.com")).thenReturn(Optional.empty());
        assertFalse(manager.userExists("missing@azreal.com"));
        assertThrows(UsernameNotFoundException.class, () -> manager.loadUserByUsername("missing@azreal.com"));
    }
}
