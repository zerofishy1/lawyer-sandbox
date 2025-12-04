// простое хранилище access-токена в памяти
let ACCESS: string | null = null;
export const setAccess = (t: string | null) => { ACCESS = t; };
export const getAccess = () => ACCESS;