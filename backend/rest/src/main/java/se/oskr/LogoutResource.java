package se.oskr;

import io.vertx.core.http.Cookie;
import io.vertx.core.http.CookieSameSite;
import io.vertx.ext.web.RoutingContext;
import jakarta.annotation.security.PermitAll;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import se.oskr.api.LogoutApi;

@ApplicationScoped
public class LogoutResource implements LogoutApi {

  @Inject RoutingContext routingContext;

  @ConfigProperty(name = "quarkus.http.auth.form.cookie-name")
  String cookieName;

  @Override
  @PermitAll
  public void logout() {
    routingContext
        .response()
        .addCookie(
            Cookie.cookie(cookieName, "")
                .setMaxAge(0)
                .setPath("/")
                .setHttpOnly(true)
                .setSecure(routingContext.request().isSSL())
                .setSameSite(CookieSameSite.STRICT));
  }
}
