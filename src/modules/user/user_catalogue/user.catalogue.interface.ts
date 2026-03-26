export interface UserCatalogue {
  id: number;
  name: string;
  canonical: string;
  publish: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserCatalogueResponse {
  id: number;
  name: string;
  canonical: string;
  publish: number;
  createdAt: Date;
  updatedAt: Date;
}
