package se.oskr;

import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;
import java.time.ZoneOffset;
import java.util.List;
import se.oskr.api.AccountsApi;
import se.oskr.core.domain.User;
import se.oskr.core.service.UserService;
import se.oskr.model.Access;
import se.oskr.model.AccessRequest;
import se.oskr.model.Account;
import se.oskr.model.AccountRequest;
import se.oskr.model.Invite;

@ApplicationScoped
@RolesAllowed("manager")
public class AccountResource implements AccountsApi {

  @Inject UserService userService;

  @Override
  public List<Account> listAccounts() {
    return userService.list().stream().map(AccountResource::toDto).toList();
  }

  @Override
  public Invite addAccount(AccountRequest body) {
    return toDto(userService.add(body.getUsername(), toDomain(body.getAccess())));
  }

  @Override
  public Account setAccountAccess(Long id, AccessRequest body) {
    return userService
        .setAccess(id, toDomain(body.getAccess()))
        .map(AccountResource::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  public Invite inviteAccount(Long id) {
    return userService.invite(id).map(AccountResource::toDto).orElseThrow(NotFoundException::new);
  }

  @Override
  public void removeAccount(Long id) {
    if (!userService.remove(id)) throw new NotFoundException();
  }

  private static se.oskr.core.domain.Access toDomain(Access access) {
    return se.oskr.core.domain.Access.valueOf(access.name());
  }

  private static Account toDto(User user) {
    Account dto = new Account();
    dto.setId(user.id);
    dto.setUsername(user.username);
    dto.setAccess(Access.valueOf(user.access.name()));
    dto.setHasPassword(user.password != null);
    dto.setIsBuiltIn(user.isBuiltIn());
    return dto;
  }

  private static Invite toDto(UserService.Invite invite) {
    Invite dto = new Invite();
    dto.setUsername(invite.user().username);
    dto.setToken(invite.token());
    dto.setExpiresAt(invite.user().inviteExpires.atOffset(ZoneOffset.UTC));
    return dto;
  }
}
