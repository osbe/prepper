package se.oskr.core;

import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import se.oskr.core.service.UserService;

@ApplicationScoped
public class Startup {

  @Inject UserService userService;

  @ConfigProperty(name = "app.auth.admin-password")
  String adminPassword;

  public void onStart(@Observes StartupEvent evt) {
    userService.ensureAdmin(adminPassword);
  }
}
