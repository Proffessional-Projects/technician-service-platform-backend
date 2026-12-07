import { Injectable, NotFoundException } from '@nestjs/common';

import { BaseSearchService } from './base-search.service';

@Injectable()
export class SearchRegistry {
  private services = new Map<string, BaseSearchService<unknown>>();

  register<T>(service: BaseSearchService<T>): void {
    this.services.set(service.entity, service);
  }

  getService<T>(entity: string): BaseSearchService<T> {
    const service = this.services.get(entity);
    if (!service) {
      throw new NotFoundException(`Search service for entity "${entity}" not found`);
    }
    return service as BaseSearchService<T>;
  }

  getAvailableEntities(): string[] {
    return Array.from(this.services.keys());
  }
}
