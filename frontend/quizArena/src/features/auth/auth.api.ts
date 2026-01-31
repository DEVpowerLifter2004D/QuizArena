import api from '../../services/http';
import type {
  RegisterDto,
  LoginDto,
  LoginResponse,
  ForgotPasswordDto,
  ResetPasswordDto,
  ApiResponse,
  User
} from './auth.types';

export const authApi = {
  register: async (data: RegisterDto) => {
    const response = await api.post<LoginResponse>('/User/register', data);
        console.log(response.data);

    return response.data;
  },                                              

  login: async (data: LoginDto) => {
    const response = await api.post<LoginResponse>('/User/login', data);
        console.log(response.data);

    return response.data;
  },

  forgotPassword: async (data: ForgotPasswordDto) => {
    const response = await api.post<ApiResponse>('/User/forgot-password', data);
    return response.data;
  },

  resetPassword: async (data: ResetPasswordDto) => {
    const response = await api.post<ApiResponse>('/User/reset-password', data);
    return response.data;
  },


// Thêm vào cuối authApi
getProfile: async (): Promise<User> => {
  const response = await api.get<User>('/User/me/profile');
  return response.data;
},
};