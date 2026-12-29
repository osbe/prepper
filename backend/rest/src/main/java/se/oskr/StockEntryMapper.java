package se.oskr;

import se.oskr.core.domain.StockEntry;
import se.oskr.core.service.ItemData;
import se.oskr.model.StockEntryRequest;

final class StockEntryMapper {

  private StockEntryMapper() {}

  static ItemData toData(StockEntryRequest body) {
    return new ItemData(
        body.getQuantity(),
        body.getCount(),
        body.getSubType(),
        body.getPurchasedDate(),
        body.getExpiryDate(),
        body.getLocation(),
        body.getNotes(),
        body.getKcalPer100());
  }

  static se.oskr.model.StockEntry toDto(StockEntry e) {
    se.oskr.model.StockEntry dto = new se.oskr.model.StockEntry();
    dto.setId(e.id);
    dto.setProductId(e.product.id);
    dto.setQuantity(e.quantity);
    dto.setCount(e.packageCount);
    dto.setSubType(e.subType);
    dto.setPurchasedDate(e.purchasedDate);
    dto.setExpiryDate(e.expiryDate);
    dto.setLocation(e.place != null ? e.place.name : null);
    dto.setNotes(e.notes);
    dto.setKcalPer100(e.kcalPer100);
    dto.setCheckedOn(e.checkedOn);
    String status = e.product.category.expiryStatus(e.expiryDate);
    dto.setExpiryStatus(status != null ? se.oskr.model.ExpiryStatus.fromValue(status) : null);
    return dto;
  }
}
