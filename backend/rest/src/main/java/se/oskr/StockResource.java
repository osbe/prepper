package se.oskr;

import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;
import java.util.List;
import se.oskr.api.StockApi;
import se.oskr.core.domain.StockEntry;
import se.oskr.core.service.ProductService;
import se.oskr.core.service.StockService;
import se.oskr.model.StockEntryPatch;
import se.oskr.model.StockEntryRequest;

@ApplicationScoped
public class StockResource implements StockApi {

  @Inject StockService stockService;

  @Inject ProductService productService;

  @Inject ProductMapper productMapper;

  @Override
  @RolesAllowed({"user", "admin"})
  public List<se.oskr.model.StockEntry> getExpiredStock() {
    return stockService.listExpired().stream().map(this::toStockEntryDto).toList();
  }

  @Override
  @RolesAllowed({"user", "admin"})
  public List<se.oskr.model.StockEntry> getExpiringStock(Integer days) {
    int d = days != null ? days : 30;
    return stockService.listExpiring(d).stream().map(this::toStockEntryDto).toList();
  }

  @Override
  @RolesAllowed({"user", "admin"})
  public List<se.oskr.model.Product> getLowStock() {
    return productService.listLowStock().stream().map(productMapper::toDto).toList();
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.StockEntry updateStockEntry(Long id, StockEntryPatch body) {
    return stockService
        .updateQuantity(id, body.getQuantity())
        .map(this::toStockEntryDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.StockEntry replaceStockEntry(Long id, StockEntryRequest body) {
    return stockService
        .update(
            id,
            body.getQuantity(),
            body.getSubType(),
            body.getPurchasedDate(),
            body.getExpiryDate(),
            body.getLocation(),
            body.getNotes())
        .map(this::toStockEntryDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public void deleteStockEntry(Long id) {
    if (!stockService.delete(id)) {
      throw new NotFoundException();
    }
  }

  private se.oskr.model.StockEntry toStockEntryDto(StockEntry e) {
    se.oskr.model.StockEntry dto = new se.oskr.model.StockEntry();
    dto.setId(e.id);
    dto.setProductId(e.product.id);
    dto.setQuantity(e.quantity);
    dto.setSubType(e.subType);
    dto.setPurchasedDate(e.purchasedDate);
    dto.setExpiryDate(e.expiryDate);
    dto.setLocation(e.location);
    dto.setNotes(e.notes);
    String status = e.product.category.expiryStatus(e.expiryDate);
    dto.setExpiryStatus(status != null ? se.oskr.model.ExpiryStatus.fromValue(status) : null);
    return dto;
  }
}
