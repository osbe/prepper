package se.oskr;

import io.quarkus.security.identity.SecurityIdentity;
import io.vertx.ext.web.RoutingContext;
import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.ForbiddenException;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.Response;
import java.util.stream.Collectors;
import se.oskr.api.MeApi;
import se.oskr.core.service.UserService;
import se.oskr.model.CurrentUser;
import se.oskr.model.PasswordChange;

@ApplicationScoped
@RolesAllowed({"user", "admin"})
public class MeResource implements MeApi {

  @Inject SecurityIdentity identity;

  @Inject UserService userService;

  @Inject LoginLimiter limiter;

  @Inject RoutingContext routingContext;

  @Override
  public CurrentUser getCurrentUser() {
    CurrentUser dto = new CurrentUser();
    dto.setUsername(identity.getAttribute(Identities.USERNAME));
    dto.setRoles(identity.getRoles().stream().sorted().collect(Collectors.toList()));
    dto.setCanWrite(identity.hasRole("admin"));
    dto.setCanManage(identity.hasRole("manager"));
    dto.setIsBuiltIn(identity.getAttribute(Identities.IS_BUILT_IN));
    return dto;
  }

  @Override
  public void changePassword(PasswordChange body) {
    long wait = limiter.secondsToWait(routingContext);
    if (wait > 0) {
      throw new WebApplicationException(
          Response.status(Response.Status.TOO_MANY_REQUESTS)
              .header(HttpHeaders.RETRY_AFTER, wait)
              .build());
    }
    if (!userService.changePassword(userId(), body.getCurrentPassword(), body.getNewPassword())) {
      limiter.addFailure(routingContext);
      throw new ForbiddenException();
    }
  }

  @Override
  public void logOutEverywhere() {
    userService.logOutEverywhere(userId());
  }

  private long userId() {
    return identity.<Long>getAttribute(Identities.USER_ID);
  }
}
