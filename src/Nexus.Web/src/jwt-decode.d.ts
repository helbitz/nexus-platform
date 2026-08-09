// Type declaration for jwt-decode
declare module 'jwt-decode' {
  export default function jwt_decode<T = any>(token: string): T;
  export function jwtDecode<T = any>(token: string): T;
}
