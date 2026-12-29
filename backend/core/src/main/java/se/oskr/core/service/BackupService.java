package se.oskr.core.service;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;
import se.oskr.core.domain.Backup;

@ApplicationScoped
public class BackupService {

  @Transactional
  public Backup last() {
    return Backup.findById(Backup.ID);
  }
}
