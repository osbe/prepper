package se.oskr.core.service;

import io.quarkus.elytron.security.common.BcryptUtil;
import io.quarkus.panache.common.Sort;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import se.oskr.core.domain.Access;
import se.oskr.core.domain.PushSubscription;
import se.oskr.core.domain.User;

/** The people who may use the app, and how they get in. */
@ApplicationScoped
public class UserService {

  /** A link with which a person chooses a password. The token is not stored. */
  public record Invite(User user, String token) {}

  private static final Duration INVITE_LASTS = Duration.ofDays(3);

  /** Bcrypt ignores everything after this. */
  private static final int MAX_PASSWORD_BYTES = 72;

  /** Compared with when there is nothing else, so that the time does not tell which names exist. */
  private static final String NO_PASSWORD = BcryptUtil.bcryptHash(UUID.randomUUID().toString());

  private final SecureRandom random = new SecureRandom();

  /** Makes sure that the spare key works, with the password from the server's settings. */
  @Transactional
  public void ensureAdmin(String password) {
    lock();
    User admin = findByUsername(User.ADMIN).orElse(null);
    if (admin == null) {
      admin = create(User.ADMIN, Access.MANAGE);
    } else if (BcryptUtil.matches(password, admin.password)) {
      return;
    }
    setPassword(admin, password);
  }

  /** The person, if the password is right. */
  @Transactional
  public Optional<User> logIn(String username, String password) {
    Optional<User> user = findByUsername(username);
    boolean isRight =
        BcryptUtil.matches(password, user.map(found -> found.password).orElse(NO_PASSWORD));
    return isRight ? user : Optional.empty();
  }

  @Transactional
  public Optional<User> findBySessionKey(String sessionKey) {
    return User.find("sessionKey", sessionKey).firstResultOptional();
  }

  @Transactional
  public List<User> list() {
    return User.listAll(Sort.by("lower(username)").disableEscaping());
  }

  @Transactional
  public Invite add(String username, Access access) {
    lock();
    String name = username.trim();
    // A colon ends the name in HTTP Basic
    if (name.isEmpty() || name.contains(":")) throw new IllegalArgumentException("Invalid name");
    if (findByUsername(name).isPresent()) throw new ConflictException("The name is taken");
    return invite(create(name, access));
  }

  /** For someone who has forgotten the password. The old one works until the link is used. */
  @Transactional
  public Optional<Invite> invite(long id) {
    return findChangeable(id).map(this::invite);
  }

  @Transactional
  public Optional<User> setAccess(long id, Access access) {
    Optional<User> user = findChangeable(id);
    user.ifPresent(found -> found.access = access);
    return user;
  }

  /** Ends the person's logins and reminders too. */
  @Transactional
  public boolean remove(long id) {
    Optional<User> user = findChangeable(id);
    user.ifPresent(User::delete);
    return user.isPresent();
  }

  @Transactional
  public Optional<User> findInvited(String token) {
    return User.find("inviteHash = ?1 AND inviteExpires > ?2", hash(token), Instant.now())
        .firstResultOptional();
  }

  /**
   * @return false if the link does not work any more
   */
  @Transactional
  public boolean acceptInvite(String token, String password) {
    checkLength(password);
    lock();
    Optional<User> user = findInvited(token);
    user.ifPresent(found -> setPassword(found, password));
    return user.isPresent();
  }

  /**
   * Ends all logins of the person, also the one that asks for it.
   *
   * @return false if the current password is wrong
   */
  @Transactional
  public boolean changePassword(long id, String current, String next) {
    checkLength(next);
    User user = findChangeable(id).orElseThrow();
    if (!BcryptUtil.matches(current, user.password)) return false;
    setPassword(user, next);
    return true;
  }

  @Transactional
  public void logOutEverywhere(long id) {
    lock();
    endLogins(User.findById(id));
  }

  private static User create(String username, Access access) {
    User user = new User();
    user.username = username;
    user.access = access;
    user.sessionKey = newSessionKey();
    user.persist();
    return user;
  }

  private Invite invite(User user) {
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    user.inviteHash = hash(token);
    user.inviteExpires = Instant.now().plus(INVITE_LASTS);
    return new Invite(user, token);
  }

  private static void setPassword(User user, String password) {
    user.password = BcryptUtil.bcryptHash(password);
    user.inviteHash = null;
    user.inviteExpires = null;
    endLogins(user);
  }

  private static void endLogins(User user) {
    user.sessionKey = newSessionKey();
    // A phone that is logged out should be quiet. It signs up again when it is back.
    PushSubscription.delete("userId", user.id);
  }

  private static String newSessionKey() {
    return UUID.randomUUID().toString();
  }

  private static Optional<User> findByUsername(String username) {
    return User.find("lower(username) = lower(?1)", username.trim()).firstResultOptional();
  }

  private static Optional<User> findChangeable(long id) {
    lock();
    Optional<User> user = User.findByIdOptional(id);
    if (user.filter(User::isBuiltIn).isPresent()) {
      throw new ConflictException("The admin account is set up on the server");
    }
    return user;
  }

  private static void checkLength(String password) {
    if (password.getBytes(StandardCharsets.UTF_8).length > MAX_PASSWORD_BYTES) {
      throw new IllegalArgumentException("The password is too long");
    }
  }

  private static String hash(String token) {
    try {
      byte[] bytes = token.getBytes(StandardCharsets.UTF_8);
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  /**
   * Must come before reading what is to change. Hibernate writes all columns, so a change at the
   * same instant would otherwise be undone, such as lowered access.
   */
  private static void lock() {
    User.getEntityManager()
        .createNativeQuery("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE")
        .executeUpdate();
  }
}
