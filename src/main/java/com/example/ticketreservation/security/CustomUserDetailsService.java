package com.example.ticketreservation.security;
import com.example.ticketreservation.repository.UserRepository;
import org.springframework.security.core.userdetails.*;
import org.springframework.stereotype.Service;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import java.util.List;
@Service
public class CustomUserDetailsService implements UserDetailsService {
    private final UserRepository users;
    public CustomUserDetailsService(UserRepository users) { this.users=users; }
    @Override public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        var user=users.findFirstByUsernameOrderByIdAsc(username).orElseThrow(() -> new UsernameNotFoundException("User not found"));
        return new org.springframework.security.core.userdetails.User(user.getUsername(),user.getPassword(),
          List.of(new SimpleGrantedAuthority("ROLE_"+user.getRole().name())));
    }
}
