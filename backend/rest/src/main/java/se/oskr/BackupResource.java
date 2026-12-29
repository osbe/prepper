package se.oskr;

import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.ZoneOffset;
import se.oskr.api.BackupApi;
import se.oskr.core.service.BackupService;
import se.oskr.model.Backup;

@ApplicationScoped
@RolesAllowed("manager")
public class BackupResource implements BackupApi {

  @Inject BackupService backupService;

  @Override
  public Backup getBackup() {
    se.oskr.core.domain.Backup backup = backupService.last();
    Backup dto = new Backup();
    if (backup.finishedAt != null) dto.setFinishedAt(backup.finishedAt.atOffset(ZoneOffset.UTC));
    dto.setIsLate(backup.isLate());
    return dto;
  }
}
