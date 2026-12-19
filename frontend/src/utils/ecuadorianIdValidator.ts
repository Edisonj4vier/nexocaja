/**
 * Utilidades de validación y generación para documentos de identidad en Ecuador
 * Basado en la normativa del Registro Civil del Ecuador y SRI.
 */

export const PROVINCES_ECUADOR: Record<string, string> = {
  '01': 'Azuay',
  '02': 'Bolívar',
  '03': 'Cañar',
  '04': 'Carchi',
  '05': 'Cotopaxi',
  '06': 'Chimborazo',
  '07': 'El Oro',
  '08': 'Esmeraldas',
  '09': 'Guayas',
  '10': 'Imbabura',
  '11': 'Loja',
  '12': 'Los Ríos',
  '13': 'Manabí',
  '14': 'Morona Santiago',
  '15': 'Napo',
  '16': 'Pastaza',
  '17': 'Pichincha',
  '18': 'Tungurahua',
  '19': 'Zamora Chinchipe',
  '20': 'Galápagos',
  '21': 'Sucumbíos',
  '22': 'Orellana',
  '23': 'Santo Domingo de los Tsáchilas',
  '24': 'Santa Elena',
  '30': 'Exterior',
};

export interface EcuadorDpaItem {
  province: string;
  city: string;
  parish: string;
  cantons: string[];
}

export const ECUADOR_DPA: Record<string, EcuadorDpaItem> = {
  '01': {
    province: 'Azuay',
    city: 'Cuenca',
    parish: 'El Sagrario',
    cantons: ['Cuenca', 'Gualaceo', 'Paute', 'Santa Isabel', 'Chordeleg', 'Sígsig', 'Camilo Ponce Enríquez', 'Girón', 'Nabón', 'San Fernando'],
  },
  '02': {
    province: 'Bolívar',
    city: 'Guaranda',
    parish: 'Ángel Polibio Chaves',
    cantons: ['Guaranda', 'San Miguel', 'Chimbo', 'Caluma', 'Echeandía', 'Chillanes', 'Las Naves'],
  },
  '03': {
    province: 'Cañar',
    city: 'Azogues',
    parish: 'Aurelio Bayas',
    cantons: ['Azogues', 'La Troncal', 'Cañar', 'Biblián', 'Déleg', 'El Tambo', 'Suscal'],
  },
  '04': {
    province: 'Carchi',
    city: 'Tulcán',
    parish: 'González Suárez',
    cantons: ['Tulcán', 'Montúfar', 'Espejo', 'Mira', 'San Pedro de Huaca', 'Bolívar'],
  },
  '05': {
    province: 'Cotopaxi',
    city: 'Latacunga',
    parish: 'La Matriz',
    cantons: ['Latacunga', 'Pujilí', 'Salcedo', 'Saquisilí', 'La Maná', 'Pangua', 'Sigchos'],
  },
  '06': {
    province: 'Chimborazo',
    city: 'Riobamba',
    parish: 'Lizarzaburu',
    cantons: ['Riobamba', 'Guano', 'Alausí', 'Colta', 'Chambo', 'Guamote', 'Pallatanga', 'Chunchi', 'Penipe', 'Cumandá'],
  },
  '07': {
    province: 'El Oro',
    city: 'Machala',
    parish: 'Machala',
    cantons: ['Machala', 'Pasaje', 'Santa Rosa', 'Huaquillas', 'Arenillas', 'Piñas', 'Zaruma', 'Portovelo', 'El Guabo', 'Balsas', 'Chilla', 'Marcabelí', 'Atahualpa'],
  },
  '08': {
    province: 'Esmeraldas',
    city: 'Esmeraldas',
    parish: 'Bartolomé Ruiz',
    cantons: ['Esmeraldas', 'Quinindé', 'Atacames', 'San Lorenzo', 'Muisne', 'Rioverde', 'Eloy Alfaro'],
  },
  '09': {
    province: 'Guayas',
    city: 'Guayaquil',
    parish: 'Tarqui',
    cantons: ['Guayaquil', 'Samborondón', 'Daule', 'Durán', 'Milagro', 'Salitre', 'Playas', 'Balzar', 'El Empalme', 'Naranjal', 'Pedro Carbo', 'Santa Lucía', 'Yaguachi'],
  },
  '10': {
    province: 'Imbabura',
    city: 'Ibarra',
    parish: 'San Francisco',
    cantons: ['Ibarra', 'Otavalo', 'Cotacachi', 'Antonio Ante', 'Pimampiro', 'Urcuquí'],
  },
  '11': {
    province: 'Loja',
    city: 'Loja',
    parish: 'El Sagrario',
    cantons: ['Loja', 'Catamayo', 'Calvas', 'Saraguro', 'Macará', 'Cariamanga', 'Paltas', 'Puyango', 'Celica', 'Espíndola', 'Gonzanamá', 'Zapotillo'],
  },
  '12': {
    province: 'Los Ríos',
    city: 'Babahoyo',
    parish: 'Clemente Baquerizo',
    cantons: ['Babahoyo', 'Quevedo', 'Buena Fe', 'Ventanas', 'Vinces', 'Valencia', 'Montalvo', 'Mocache', 'Puebloviejo', 'Urdaneta'],
  },
  '13': {
    province: 'Manabí',
    city: 'Portoviejo',
    parish: 'Portoviejo',
    cantons: ['Portoviejo', 'Manta', 'Chone', 'Montecristi', 'Jipijapa', 'Sucre', 'El Carmen', 'Bolívar', 'Rocafuerte', 'Pedernales', 'Tosagua', 'Santa Ana'],
  },
  '14': {
    province: 'Morona Santiago',
    city: 'Macas',
    parish: 'Macas',
    cantons: ['Morona', 'Gualaquiza', 'Sucúa', 'Palora', 'Santiago', 'Méndez', 'Limón Indanza', 'Taisha'],
  },
  '15': {
    province: 'Napo',
    city: 'Tena',
    parish: 'Tena',
    cantons: ['Tena', 'Archidona', 'El Chaco', 'Quijos', 'Carlos Julio Arosemena Tola'],
  },
  '16': {
    province: 'Pastaza',
    city: 'Puyo',
    parish: 'Puyo',
    cantons: ['Pastaza', 'Mera', 'Santa Clara', 'Arajuno'],
  },
  '17': {
    province: 'Pichincha',
    city: 'Quito',
    parish: 'Iñaquito',
    cantons: ['Quito', 'Rumiñahui', 'Mejía', 'Cayambe', 'Pedro Moncayo', 'San Miguel de los Bancos', 'Pedro Vicente Maldonado', 'Puerto Quito'],
  },
  '18': {
    province: 'Tungurahua',
    city: 'Ambato',
    parish: 'La Matriz',
    cantons: ['Ambato', 'Baños de Agua Santa', 'Pelileo', 'Píllaro', 'Cevallos', 'Tisaleo', 'Quero', 'Mocha', 'Patate'],
  },
  '19': {
    province: 'Zamora Chinchipe',
    city: 'Zamora',
    parish: 'Zamora',
    cantons: ['Zamora', 'Yantzaza', 'El Pangui', 'Centinela del Cóndor', 'Nangaritza', 'Chinchipe', 'Palanda'],
  },
  '20': {
    province: 'Galápagos',
    city: 'San Cristóbal',
    parish: 'Puerto Baquerizo Moreno',
    cantons: ['San Cristóbal', 'Santa Cruz', 'Isabela'],
  },
  '21': {
    province: 'Sucumbíos',
    city: 'Lago Agrio',
    parish: 'Nueva Loja',
    cantons: ['Lago Agrio', 'Shushufindi', 'Cáscales', 'Cuyabeno', 'Gonzalo Pizarro', 'Putumayo'],
  },
  '22': {
    province: 'Orellana',
    city: 'Francisco de Orellana',
    parish: 'Puerto Francisco de Orellana',
    cantons: ['Francisco de Orellana', 'La Joya de los Sachas', 'Loreto', 'Aguarico'],
  },
  '23': {
    province: 'Santo Domingo de los Tsáchilas',
    city: 'Santo Domingo',
    parish: 'Chiguilpe',
    cantons: ['Santo Domingo', 'La Concordia'],
  },
  '24': {
    province: 'Santa Elena',
    city: 'Santa Elena',
    parish: 'Santa Elena',
    cantons: ['Santa Elena', 'La Libertad', 'Salinas'],
  },
  '30': {
    province: 'Exterior',
    city: 'Consulado del Exterior',
    parish: 'Exterior',
    cantons: ['Consulado del Exterior'],
  },
};

export function getLocationFromProvinceCode(provCode?: string): EcuadorDpaItem | null {
  if (!provCode) return null;
  return ECUADOR_DPA[provCode] || null;
}

export function getLocationByProvinceName(provinceName?: string): EcuadorDpaItem | null {
  if (!provinceName) return null;
  const entry = Object.values(ECUADOR_DPA).find(
    (item) => item.province.toLowerCase() === provinceName.trim().toLowerCase()
  );
  return entry || null;
}

export interface IdentificationValidationResult {
  isValid: boolean;
  error?: string;
  province?: string;
  city?: string;
  parish?: string;
  cantons?: string[];
  documentType?: 'Cédula' | 'RUC' | 'Pasaporte';
}

/**
 * Valida una cédula ecuatoriana de 10 dígitos mediante el algoritmo Módulo 10
 */
export function validateEcuadorianCedula(cedula: string): IdentificationValidationResult {
  if (!cedula || typeof cedula !== 'string') {
    return { isValid: false, error: 'La cédula es requerida', documentType: 'Cédula' };
  }

  const clean = cedula.trim();

  // Debe tener solo números
  if (!/^\d+$/.test(clean)) {
    return { isValid: false, error: 'La cédula solo debe contener dígitos numéricos', documentType: 'Cédula' };
  }

  // Debe tener exactamente 10 dígitos
  if (clean.length !== 10) {
    return {
      isValid: false,
      error: `La cédula debe tener exactamente 10 dígitos (actualmente ${clean.length})`,
      documentType: 'Cédula',
    };
  }

  // Validar código de provincia (dos primeros dígitos: 01 a 24 o 30)
  const provCode = clean.substring(0, 2);
  const province = PROVINCES_ECUADOR[provCode];
  if (!province) {
    return {
      isValid: false,
      error: `Código de provincia no válido (${provCode}). Debe ser entre 01 y 24, o 30`,
      documentType: 'Cédula',
    };
  }

  // Tercer dígito debe ser menor a 6 para personas naturales
  const thirdDigit = Number.parseInt(clean.charAt(2), 10);
  if (thirdDigit < 0 || thirdDigit > 5) {
    return {
      isValid: false,
      error: 'Tercer dígito inválido para persona natural (debe ser entre 0 y 5)',
      province,
      documentType: 'Cédula',
    };
  }

  // Algoritmo Módulo 10 con coeficientes 2, 1, 2, 1, 2, 1, 2, 1, 2
  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let sum = 0;

  for (let i = 0; i < 9; i++) {
    let product = Number.parseInt(clean.charAt(i), 10) * coefficients[i];
    if (product >= 10) {
      product -= 9;
    }
    sum += product;
  }

  const verifierDigit = (10 - (sum % 10)) % 10;
  const lastDigit = Number.parseInt(clean.charAt(9), 10);

  if (verifierDigit !== lastDigit) {
    return {
      isValid: false,
      error: 'Dígito verificador incorrecto. La cédula ingresada no existe',
      province,
      documentType: 'Cédula',
    };
  }

  const dpa = ECUADOR_DPA[provCode];

  return {
    isValid: true,
    province,
    city: dpa?.city,
    parish: dpa?.parish,
    cantons: dpa?.cantons,
    documentType: 'Cédula',
  };
}

/**
 * Valida un RUC ecuatoriano de 13 dígitos
 */
export function validateEcuadorianRuc(ruc: string): IdentificationValidationResult {
  if (!ruc || typeof ruc !== 'string') {
    return { isValid: false, error: 'El RUC es requerido', documentType: 'RUC' };
  }

  const clean = ruc.trim();

  if (!/^\d+$/.test(clean)) {
    return { isValid: false, error: 'El RUC solo debe contener dígitos numéricos', documentType: 'RUC' };
  }

  if (clean.length !== 13) {
    return {
      isValid: false,
      error: `El RUC debe tener exactamente 13 dígitos (actualmente ${clean.length})`,
      documentType: 'RUC',
    };
  }

  const provCode = clean.substring(0, 2);
  const dpa = ECUADOR_DPA[provCode];
  const province = dpa ? dpa.province : PROVINCES_ECUADOR[provCode];
  if (!province) {
    return { isValid: false, error: 'Código de provincia no válido en el RUC', documentType: 'RUC' };
  }

  const thirdDigit = Number.parseInt(clean.charAt(2), 10);

  // 1. RUC de Persona Natural (tercer dígito entre 0 y 5)
  if (thirdDigit >= 0 && thirdDigit <= 5) {
    const cedulaPart = clean.substring(0, 10);
    const cedulaValidation = validateEcuadorianCedula(cedulaPart);
    if (!cedulaValidation.isValid) {
      return { isValid: false, error: `Base de cédula inválida: ${cedulaValidation.error}`, documentType: 'RUC' };
    }
    const establishment = clean.substring(10, 13);
    if (establishment === '000') {
      return { isValid: false, error: 'El código de establecimiento no puede ser 000', documentType: 'RUC' };
    }
    return {
      isValid: true,
      province,
      city: dpa?.city,
      parish: dpa?.parish,
      cantons: dpa?.cantons,
      documentType: 'RUC',
    };
  }

  // 2. RUC de Persona Jurídica Privada o Extranjeros sin cédula (tercer dígito = 9)
  if (thirdDigit === 9) {
    const coefficients = [4, 3, 2, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      sum += Number.parseInt(clean.charAt(i), 10) * coefficients[i];
    }
    const remainder = sum % 11;
    const verifier = remainder === 0 ? 0 : 11 - remainder;
    if (verifier !== Number.parseInt(clean.charAt(9), 10)) {
      return { isValid: false, error: 'Dígito verificador de RUC jurídico incorrecto', province, documentType: 'RUC' };
    }
    const establishment = clean.substring(10, 13);
    if (establishment === '000') {
      return { isValid: false, error: 'El establecimiento del RUC no puede ser 000', documentType: 'RUC' };
    }
    return {
      isValid: true,
      province,
      city: dpa?.city,
      parish: dpa?.parish,
      cantons: dpa?.cantons,
      documentType: 'RUC',
    };
  }

  // 3. RUC de Institución Pública (tercer dígito = 6)
  if (thirdDigit === 6) {
    const coefficients = [3, 2, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < 8; i++) {
      sum += Number.parseInt(clean.charAt(i), 10) * coefficients[i];
    }
    const remainder = sum % 11;
    const verifier = remainder === 0 ? 0 : 11 - remainder;
    if (verifier !== Number.parseInt(clean.charAt(8), 10)) {
      return { isValid: false, error: 'Dígito verificador de RUC público incorrecto', province, documentType: 'RUC' };
    }
    const establishment = clean.substring(9, 13);
    if (establishment === '0000') {
      return { isValid: false, error: 'El establecimiento del RUC público no puede ser 0000', documentType: 'RUC' };
    }
    return {
      isValid: true,
      province,
      city: dpa?.city,
      parish: dpa?.parish,
      cantons: dpa?.cantons,
      documentType: 'RUC',
    };
  }

  return { isValid: false, error: 'Tercer dígito de RUC inválido', province, documentType: 'RUC' };
}

/**
 * Valida un Pasaporte
 */
export function validatePassport(passport: string): IdentificationValidationResult {
  if (!passport || typeof passport !== 'string') {
    return { isValid: false, error: 'El pasaporte es requerido', documentType: 'Pasaporte' };
  }
  const clean = passport.trim();
  if (clean.length < 5 || clean.length > 20) {
    return { isValid: false, error: 'El pasaporte debe tener entre 5 y 20 caracteres', documentType: 'Pasaporte' };
  }
  if (!/^[a-zA-Z0-9]+$/.test(clean)) {
    return { isValid: false, error: 'El pasaporte solo puede contener letras y números', documentType: 'Pasaporte' };
  }
  return { isValid: true, documentType: 'Pasaporte' };
}

/**
 * Validador unificado según el tipo de documento seleccionado
 */
export function validateIdentification(
  type: string,
  number: string,
  personType?: 'NATURAL' | 'LEGAL',
): IdentificationValidationResult {
  const normType = (type || '').trim().toLowerCase();
  const cleanNumber = (number || '').trim();

  if (personType === 'LEGAL' && normType !== 'ruc') {
    return {
      isValid: false,
      error: 'Una persona jurídica debe registrarse únicamente con RUC',
    };
  }

  if (normType === 'cédula' || normType === 'cedula' || normType === 'ci') {
    return validateEcuadorianCedula(cleanNumber);
  }
  if (normType === 'ruc') {
    const rucResult = validateEcuadorianRuc(cleanNumber);
    if (!rucResult.isValid) {
      return rucResult;
    }
    const thirdDigit = Number.parseInt(cleanNumber[2], 10);
    if (personType === 'LEGAL' && thirdDigit !== 6 && thirdDigit !== 9) {
      return {
        isValid: false,
        error: 'El RUC jurídico debe tener 3er dígito 9 (sociedad privada) o 6 (entidad pública)',
      };
    }
    return rucResult;
  }
  if (normType === 'pasaporte') {
    return validatePassport(cleanNumber);
  }
  return { isValid: false, error: 'Tipo de identificación no soportado (CEDULA, RUC o PASAPORTE)' };
}

/**
 * Genera una cédula ecuatoriana matemáticamente válida para tests o datos de prueba.
 * @param provinceCode Código de provincia de 2 dígitos (ej. '17' para Pichincha)
 */
export function generateValidCedula(provinceCode = '17'): string {
  // Asegurar provincia válida
  const prov = PROVINCES_ECUADOR[provinceCode] ? provinceCode : '17';
  // 3er dígito entre 0 y 5
  const thirdDigit = Math.floor(Math.random() * 6).toString();
  // 6 dígitos aleatorios
  let base = `${prov}${thirdDigit}`;
  for (let i = 0; i < 6; i++) {
    base += Math.floor(Math.random() * 10).toString();
  }

  // Calcular dígito verificador Módulo 10
  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    let product = Number.parseInt(base.charAt(i), 10) * coefficients[i];
    if (product >= 10) {
      product -= 9;
    }
    sum += product;
  }
  const verifier = (10 - (sum % 10)) % 10;
  return `${base}${verifier}`;
}
