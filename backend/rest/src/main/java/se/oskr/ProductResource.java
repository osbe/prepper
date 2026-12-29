package se.oskr;

import jakarta.annotation.security.RolesAllowed;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.NotFoundException;
import java.util.List;
import se.oskr.api.ProductsApi;
import se.oskr.core.domain.Answer;
import se.oskr.core.domain.Category;
import se.oskr.core.service.ProductService;
import se.oskr.core.service.StockService;
import se.oskr.model.AnswerRequest;
import se.oskr.model.MoveRequest;
import se.oskr.model.ProductRequest;
import se.oskr.model.StockEntryRequest;

@ApplicationScoped
public class ProductResource implements ProductsApi {

  @Inject ProductService productService;

  @Inject ProductMapper productMapper;

  @Inject StockService stockService;

  @Override
  @RolesAllowed({"user", "admin"})
  public List<se.oskr.model.Product> listProducts(se.oskr.model.Category category) {
    var coreCategory = category != null ? Category.valueOf(category.name()) : null;
    return productService.list(coreCategory).stream().map(productMapper::toDto).toList();
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.Product createProduct(ProductRequest body) {
    var product = productService.create(productMapper.toData(body));
    return productMapper.toDto(product);
  }

  @Override
  @RolesAllowed({"user", "admin"})
  public se.oskr.model.Product getProduct(Long id) {
    return productService
        .findById(id)
        .map(productMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.Product updateProduct(Long id, ProductRequest body) {
    return productService
        .update(id, productMapper.toData(body))
        .map(productMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.Product answerProduct(Long id, AnswerRequest body) {
    var answer = body.getAnswer() != null ? Answer.valueOf(body.getAnswer().name()) : null;
    return productService
        .answer(id, answer)
        .map(productMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.Product moveProduct(Long id, MoveRequest body) {
    return productService
        .move(id, body.getLocation())
        .map(productMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }

  @Override
  @RolesAllowed("admin")
  public void deleteProduct(Long id) {
    if (!productService.delete(id)) {
      throw new NotFoundException();
    }
  }

  @Override
  @RolesAllowed({"user", "admin"})
  public List<se.oskr.model.StockEntry> listProductStock(Long id) {
    if (productService.findById(id).isEmpty()) {
      throw new NotFoundException();
    }
    return stockService.listForProduct(id).stream().map(StockEntryMapper::toDto).toList();
  }

  @Override
  @RolesAllowed("admin")
  public se.oskr.model.StockEntry createStockEntry(Long id, StockEntryRequest body) {
    return stockService
        .create(id, StockEntryMapper.toData(body), body.getOperationId())
        .map(StockEntryMapper::toDto)
        .orElseThrow(NotFoundException::new);
  }
}
