package se.oskr.core.service;

import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import se.oskr.core.domain.Backup;
import se.oskr.core.domain.Household;
import se.oskr.core.domain.ReminderState;
import se.oskr.core.domain.StockEntry;

/**
 * Reminds the household to check its supplies and to use what soon expires, and warns those who
 * manage people when the backups have stopped.
 */
@ApplicationScoped
public class ReminderService {

  private static final int EXPIRES_WITHIN_DAYS = 30;

  /** Items that expire a few days apart are gathered into one reminder. */
  private static final int DAYS_BETWEEN_EXPIRY_REMINDERS = 7;

  private static final int DAYS_BETWEEN_CHECK_REMINDERS = 30;

  private static final int MAX_NAMES = 3;

  @Inject PushService pushService;

  @Inject BackupService backupService;

  @Scheduled(cron = "{app.reminder.cron}", timeZone = "{app.reminder.time-zone}")
  void daily() {
    remind(LocalDate.now());
  }

  /** What nobody could be told about is tried again the next day. */
  @Transactional
  public void remind(LocalDate today) {
    // The lock keeps two servers from both sending, such as during an update
    ReminderState state = ReminderState.findById(ReminderState.ID, LockModeType.PESSIMISTIC_WRITE);
    remindOfCheck(state, today);
    remindOfExpiry(state, today);
    warnOfBackup(state, today);
  }

  private void remindOfCheck(ReminderState state, LocalDate today) {
    if (isRecent(state.checkSentOn, today, DAYS_BETWEEN_CHECK_REMINDERS)) return;
    int months =
        Household.<Household>findByIdOptional(Household.ID)
            .map(household -> household.checkEveryMonths)
            .orElse(Household.DEFAULT_CHECK_EVERY_MONTHS);
    long due = StockEntry.count("checkedOn IS NULL OR checkedOn <= ?1", today.minusMonths(months));
    if (due > 0 && pushService.sendToAll(message(PushMessage.Type.CHECK_DUE, due, null))) {
      state.checkSentOn = today;
    }
  }

  private void remindOfExpiry(ReminderState state, LocalDate today) {
    if (isRecent(state.expirySentOn, today, DAYS_BETWEEN_EXPIRY_REMINDERS)) return;
    List<StockEntry> expiring =
        StockEntry.list(
            """
            expiryDate BETWEEN ?1 AND ?2
            AND (expiryRemindedFor IS NULL OR expiryRemindedFor <> expiryDate)
            ORDER BY expiryDate, id\
            """,
            today,
            today.plusDays(EXPIRES_WITHIN_DAYS));
    if (expiring.isEmpty()) return;

    List<String> names =
        expiring.stream()
            .map(entry -> Objects.requireNonNullElse(entry.subType, entry.product.name))
            .distinct()
            .limit(MAX_NAMES)
            .toList();
    if (pushService.sendToAll(message(PushMessage.Type.EXPIRING, (long) expiring.size(), names))) {
      state.expirySentOn = today;
      expiring.forEach(entry -> entry.expiryRemindedFor = entry.expiryDate);
    }
  }

  private void warnOfBackup(ReminderState state, LocalDate today) {
    Backup backup = backupService.last();
    if (!backup.isLate() || today.equals(state.backupSentOn)) return;
    long days = backup.age().toDays();
    if (pushService.sendToManagers(message(PushMessage.Type.BACKUP_LATE, days, null))) {
      state.backupSentOn = today;
    }
  }

  private static PushMessage message(PushMessage.Type type, Long count, List<String> names) {
    return PushMessage.of(type, count, names);
  }

  private static boolean isRecent(LocalDate sentOn, LocalDate today, int days) {
    return sentOn != null && sentOn.isAfter(today.minusDays(days));
  }
}
