package br.senac.fullstack.config;

import br.senac.fullstack.model.Usuario;
import br.senac.fullstack.repository.AmbienteValidacaoRepository;
import br.senac.fullstack.repository.StartupRepository;
import br.senac.fullstack.repository.UsuarioRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.provisioning.UserDetailsManager;

import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

public class DatabaseUserDetailsManager implements UserDetailsManager {

    private final ObjectProvider<UsuarioRepository> usuarioRepositoryProvider;
    private final ObjectProvider<StartupRepository> startupRepositoryProvider;
    private final ObjectProvider<AmbienteValidacaoRepository> ambienteRepositoryProvider;
    private final Map<String, UserDetails> memory = new ConcurrentHashMap<>();

    public DatabaseUserDetailsManager(
            ObjectProvider<UsuarioRepository> usuarioRepositoryProvider,
            ObjectProvider<StartupRepository> startupRepositoryProvider,
            ObjectProvider<AmbienteValidacaoRepository> ambienteRepositoryProvider) {
        this.usuarioRepositoryProvider = usuarioRepositoryProvider;
        this.startupRepositoryProvider = startupRepositoryProvider;
        this.ambienteRepositoryProvider = ambienteRepositoryProvider;
    }

    private String normalize(String username) {
        return username == null ? "" : username.trim().toLowerCase(Locale.ROOT);
    }

    private UsuarioRepository usuarioRepo() {
        return usuarioRepositoryProvider != null ? usuarioRepositoryProvider.getIfAvailable() : null;
    }

    private StartupRepository startupRepo() {
        return startupRepositoryProvider != null ? startupRepositoryProvider.getIfAvailable() : null;
    }

    private AmbienteValidacaoRepository ambienteRepo() {
        return ambienteRepositoryProvider != null ? ambienteRepositoryProvider.getIfAvailable() : null;
    }

    @Override
    public void createUser(UserDetails user) {
        String key = normalize(user.getUsername());
        memory.put(key, user);
        UsuarioRepository repo = usuarioRepo();
        if (repo != null && !repo.existsByEmail(user.getUsername())) {
            Usuario entity = new Usuario(user.getUsername(), user.getUsername(), user.getPassword());
            entity.setAtivo(user.isEnabled());
            repo.save(entity);
        }
    }

    @Override
    public void updateUser(UserDetails user) {
        String key = normalize(user.getUsername());
        memory.put(key, user);
        UsuarioRepository repo = usuarioRepo();
        if (repo != null) {
            repo.findByEmail(user.getUsername()).ifPresent(entity -> {
                entity.setSenhaHash(user.getPassword());
                entity.setAtivo(user.isEnabled());
                repo.save(entity);
            });
        }
    }

    @Override
    public void deleteUser(String username) {
        memory.remove(normalize(username));
        UsuarioRepository repo = usuarioRepo();
        if (repo != null) {
            repo.findByEmail(username).ifPresent(repo::delete);
        }
    }

    @Override
    public void changePassword(String oldPassword, String newPassword) {
        Authentication current = SecurityContextHolder.getContext().getAuthentication();
        if (current == null) {
            throw new IllegalStateException("Usuario nao autenticado para alteracao de senha.");
        }
        UserDetails existing = loadUserByUsername(current.getName());
        UserDetails updated = User.withUserDetails(existing).password(newPassword).build();
        updateUser(updated);
    }

    @Override
    public boolean userExists(String username) {
        if (memory.containsKey(normalize(username))) {
            return true;
        }
        UsuarioRepository repo = usuarioRepo();
        return repo != null && repo.existsByEmail(username);
    }

    @Override
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        String key = normalize(username);
        UserDetails cached = memory.get(key);
        if (cached != null) {
            return cached;
        }

        UsuarioRepository repo = usuarioRepo();
        if (repo != null) {
            Optional<Usuario> found = repo.findByEmail(username);
            if (found.isPresent()) {
                Usuario entity = found.get();
                if (entity.getSenhaHash() != null && !entity.getSenhaHash().isBlank()) {
                    String role = resolveRole(entity.getEmail());
                    UserDetails loaded = User.withUsername(entity.getEmail())
                            .password(entity.getSenhaHash())
                            .roles(role)
                            .disabled(!entity.isAtivo())
                            .build();
                    memory.put(key, loaded);
                    return loaded;
                }
            }
        }

        throw new UsernameNotFoundException("Usuario nao encontrado: " + username);
    }

    private String resolveRole(String email) {
        StartupRepository startups = startupRepo();
        if (startups != null && startups.findByEmail(email).isPresent()) {
            return "STARTUP";
        }
        AmbienteValidacaoRepository ambientes = ambienteRepo();
        if (ambientes != null && ambientes.findByEmailContato(email).isPresent()) {
            return "AMBIENTE_VALIDACAO";
        }
        return "USER";
    }
}
