package se.oskr;

import io.quarkus.security.AuthenticationFailedException;
import io.quarkus.security.identity.AuthenticationRequestContext;
import io.quarkus.security.identity.IdentityProvider;
import io.quarkus.security.identity.SecurityIdentity;
import io.quarkus.security.identity.request.UsernamePasswordAuthenticationRequest;
import io.quarkus.vertx.http.runtime.security.HttpSecurityUtils;
import io.smallrye.mutiny.Uni;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import se.oskr.core.service.UserService;

@ApplicationScoped
public class UserIdentityProvider
    implements IdentityProvider<UsernamePasswordAuthenticationRequest> {

  @Inject UserService userService;

  @Inject LoginLimiter limiter;

  @Override
  public Class<UsernamePasswordAuthenticationRequest> getRequestType() {
    return UsernamePasswordAuthenticationRequest.class;
  }

  @Override
  public Uni<SecurityIdentity> authenticate(
      UsernamePasswordAuthenticationRequest request, AuthenticationRequestContext context) {
    RoutingContext routing = HttpSecurityUtils.getRoutingContextAttribute(request);
    return context.runBlocking(
        () -> {
          // Again, for requests that were let in before others had failed
          if (limiter.secondsToWait(routing) > 0) throw new AuthenticationFailedException();
          return userService
              .logIn(request.getUsername(), new String(request.getPassword().getPassword()))
              .map(Identities::of)
              .orElseThrow(
                  () -> {
                    limiter.addFailure(routing);
                    return new AuthenticationFailedException();
                  });
        });
  }
}
