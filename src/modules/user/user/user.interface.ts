export interface User {
  id: number;
  email: string;
  name: string | null;
  phone?: string;
  password: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IUserResponse {
  id: number;
  email: string;
  name: string | null;
  phone: string;
  password?: string;
  createdAt: Date;
  updatedAt: Date;
}
export type UserWithoutPassword = Omit<User, 'password'>;
