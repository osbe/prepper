package se.oskr;

import jakarta.annotation.security.PermitAll;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;
import se.oskr.api.InvitesApi;
import se.oskr.core.service.UserService;
import se.oskr.model.InviteAcceptance;
import se.oskr.model.InviteToken;
import se.oskr.model.InvitedPerson;

/** Open to everyone: the token is the proof. */
@ApplicationScoped
@PermitAll
public class InviteResource implements InvitesApi {

  @Inject UserService userService;

  @Override
  public InvitedPerson findInvite(InviteToken body) {
    InvitedPerson dto = new InvitedPerson();
    dto.setUsername(
        userService.findInvited(body.getToken()).orElseThrow(NotFoundException::new).username);
    return dto;
  }

  @Override
  public void acceptInvite(InviteAcceptance body) {
    if (!userService.acceptInvite(body.getToken(), body.getPassword())) {
      throw new NotFoundException();
    }
  }
}
