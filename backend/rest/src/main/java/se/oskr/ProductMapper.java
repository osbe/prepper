package se.oskr;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import se.oskr.core.domain.Area;
import se.oskr.core.domain.Category;
import se.oskr.core.domain.Product;
import se.oskr.core.domain.Tracking;
import se.oskr.core.domain.Unit;
import se.oskr.core.service.ProductData;
import se.oskr.core.service.ProductService;
import se.oskr.model.ProductRequest;

@ApplicationScoped
class ProductMapper {

  @Inject ProductService productService;

  ProductData toData(ProductRequest body) {
    return new ProductData(
        body.getName(),
        Category.valueOf(body.getCategory().name()),
        Unit.valueOf(body.getUnit().name()),
        body.getTargetQuantity(),
        body.getNotes(),
        body.getArea() != null ? Area.valueOf(body.getArea().name()) : null,
        body.getTracking() != null ? Tracking.valueOf(body.getTracking().name()) : null,
        body.getFollowsHousehold(),
        body.getKcalPer100());
  }

  se.oskr.model.Product toDto(Product p) {
    se.oskr.model.Product dto = new se.oskr.model.Product();
    dto.setId(p.id);
    dto.setName(p.name);
    dto.setCategory(se.oskr.model.Category.valueOf(p.category.name()));
    dto.setUnit(se.oskr.model.Unit.valueOf(p.unit.name()));
    dto.setTargetQuantity(p.targetQuantity);
    dto.setCurrentStock(productService.currentStock(p.id));
    dto.setNotes(p.notes);
    dto.setArea(se.oskr.model.Area.valueOf(p.area.name()));
    dto.setTracking(se.oskr.model.Tracking.valueOf(p.tracking.name()));
    dto.setAnswer(p.answer != null ? se.oskr.model.Answer.valueOf(p.answer.name()) : null);
    dto.setLocation(p.place != null ? p.place.name : null);
    dto.setFollowsHousehold(p.targetPerPersonDay != null);
    dto.setKcalPer100(p.kcalPer100);
    return dto;
  }
}
