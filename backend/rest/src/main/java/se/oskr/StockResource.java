package se.oskr;

import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;
import java.util.List;
import se.oskr.api.StockApi;
import se.oskr.core.service.ProductService;
import se.oskr.core.service.StockService;
import se.oskr.model.CheckRequest;
import se.oskr.model.CountChange;
import se.oskr.model.KnownItem;
import se.oskr.model.MoveRequest;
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
    return stockService.listExpired().stream().map(StockEntryMapper::toDto).toList();
  }

  @Override
  @RolesAllowed({"user", "admin"})
  public List<se.oskr.model.StockEntry> getExpiringStock(Integer days) {
    int d = days != null ? days : 30;
    return stockService.listExpiring(d).stream().map(StockEntryMapper::toDto).toList();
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
        .map(StockEntryMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.StockEntry replaceStockEntry(Long id, StockEntryRequest body) {
    return stockService
        .update(id, StockEntryMapper.toData(body))
        .map(StockEntryMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public void deleteStockEntry(Long id) {
    if (!stockService.delete(id)) {
      throw new NotFoundException();
    }
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.StockEntry moveStockEntry(Long id, MoveRequest body) {
    return stockService
        .move(id, body.getLocation())
        .map(StockEntryMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.StockEntry checkStockEntry(Long id, CheckRequest body) {
    return stockService
        .check(id, body.getCheckedOn())
        .map(StockEntryMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public void changeStockEntryCount(Long id, CountChange body) {
    if (!stockService.changeCount(id, body.getChange(), body.getOperationId())) {
      throw new NotFoundException();
    }
  }

  @Override
  @RolesAllowed({"user", "admin"})
  public List<KnownItem> listKnownItems() {
    return stockService.listKnownItems().stream()
        .map(
            item -> {
              KnownItem dto = new KnownItem();
              dto.setProductId(item.productId());
              dto.setName(item.name());
              dto.setQuantity(item.quantity());
              dto.setKcalPer100(item.kcalPer100());
              return dto;
            })
        .toList();
  }
}
