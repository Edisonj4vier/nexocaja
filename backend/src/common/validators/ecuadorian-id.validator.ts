/**
 * Utilidades de validación de documentos de identidad ecuatorianos para el Backend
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

export const ECUADOR_DPA: Record<
  string,
  { province: string; city: string; parish: string }
> = {
  '01': { province: 'Azuay', city: 'Cuenca', parish: 'El Sagrario' },
  '02': {
    province: 'Bolívar',
    city: 'Guaranda',
    parish: 'Ángel Polibio Chaves',
  },
  '03': { province: 'Cañar', city: 'Azogues', parish: 'Aurelio Bayas' },
  '04': { province: 'Carchi', city: 'Tulcán', parish: 'González Suárez' },
  '05': { province: 'Cotopaxi', city: 'Latacunga', parish: 'La Matriz' },
  '06': { province: 'Chimborazo', city: 'Riobamba', parish: 'Lizarzaburu' },
  '07': { province: 'El Oro', city: 'Machala', parish: 'Machala' },
  '08': {
    province: 'Esmeraldas',
    city: 'Esmeraldas',
    parish: 'Bartolomé Ruiz',
  },
  '09': { province: 'Guayas', city: 'Guayaquil', parish: 'Tarqui' },
  '10': { province: 'Imbabura', city: 'Ibarra', parish: 'San Francisco' },
  '11': { province: 'Loja', city: 'Loja', parish: 'El Sagrario' },
  '12': {
    province: 'Los Ríos',
    city: 'Babahoyo',
    parish: 'Clemente Baquerizo',
  },
  '13': { province: 'Manabí', city: 'Portoviejo', parish: 'Portoviejo' },
  '14': { province: 'Morona Santiago', city: 'Macas', parish: 'Macas' },
  '15': { province: 'Napo', city: 'Tena', parish: 'Tena' },
  '16': { province: 'Pastaza', city: 'Puyo', parish: 'Puyo' },
  '17': { province: 'Pichincha', city: 'Quito', parish: 'Iñaquito' },
  '18': { province: 'Tungurahua', city: 'Ambato', parish: 'La Matriz' },
  '19': { province: 'Zamora Chinchipe', city: 'Zamora', parish: 'Zamora' },
  '20': {
    province: 'Galápagos',
    city: 'San Cristóbal',
    parish: 'Puerto Baquerizo Moreno',
  },
  '21': { province: 'Sucumbíos', city: 'Lago Agrio', parish: 'Nueva Loja' },
  '22': {
    province: 'Orellana',
    city: 'Francisco de Orellana',
    parish: 'Puerto Francisco de Orellana',
  },
  '23': {
    province: 'Santo Domingo de los Tsáchilas',
    city: 'Santo Domingo',
    parish: 'Chiguilpe',
  },
  '24': { province: 'Santa Elena', city: 'Santa Elena', parish: 'Santa Elena' },
  '30': {
    province: 'Exterior',
    city: 'Consulado del Exterior',
    parish: 'Exterior',
  },
};

export interface IdentificationValidationResult {
  isValid: boolean;
  error?: string;
  province?: string;
  city?: string;
  parish?: string;
}

/**
 * Valida una cédula ecuatoriana de 10 dígitos mediante el algoritmo Módulo 10
 */
export function validateEcuadorianCedula(
  cedula: string,
): IdentificationValidationResult {
  if (!cedula || typeof cedula !== 'string') {
    return { isValid: false, error: 'La cédula es requerida' };
  }

  const clean = cedula.trim();

  // Debe contener solo números
  if (!/^\d+$/.test(clean)) {
    return {
      isValid: false,
      error: 'La cédula debe contener exclusivamente números',
    };
  }

  // Exactamente 10 dígitos
  if (clean.length !== 10) {
    return {
      isValid: false,
      error: `La cédula debe tener exactamente 10 dígitos (actualmente ${clean.length})`,
    };
  }

  // Código de provincia
  const provCode = clean.substring(0, 2);
  const province = PROVINCES_ECUADOR[provCode];
  if (!province) {
    return {
      isValid: false,
      error: `Código de provincia no válido (${provCode})`,
    };
  }

  // Tercer dígito menor a 6 para personas naturales
  const thirdDigit = Number.parseInt(clean.charAt(2), 10);
  if (thirdDigit < 0 || thirdDigit > 5) {
    return {
      isValid: false,
      error: 'Tercer dígito inválido para persona natural (debe ser de 0 a 5)',
    };
  }

  // Módulo 10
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
      error: 'Dígito verificador incorrecto. Cédula no válida',
    };
  }

  const dpa = ECUADOR_DPA[provCode];
  return { isValid: true, province, city: dpa?.city, parish: dpa?.parish };
}

/**
 * Valida un RUC ecuatoriano de 13 dígitos
 */
export function validateEcuadorianRuc(
  ruc: string,
): IdentificationValidationResult {
  if (!ruc || typeof ruc !== 'string') {
    return { isValid: false, error: 'El RUC es requerido' };
  }

  const clean = ruc.trim();

  if (!/^\d+$/.test(clean)) {
    return {
      isValid: false,
      error: 'El RUC debe contener exclusivamente números',
    };
  }

  if (clean.length !== 13) {
    return {
      isValid: false,
      error: `El RUC debe tener exactamente 13 dígitos (actualmente ${clean.length})`,
    };
  }

  const provCode = clean.substring(0, 2);
  const province = PROVINCES_ECUADOR[provCode];
  if (!province) {
    return { isValid: false, error: 'Código de provincia no válido en el RUC' };
  }

  const thirdDigit = Number.parseInt(clean.charAt(2), 10);

  // Persona Natural
  if (thirdDigit >= 0 && thirdDigit <= 5) {
    const cedulaPart = clean.substring(0, 10);
    const cedulaRes = validateEcuadorianCedula(cedulaPart);
    if (!cedulaRes.isValid) {
      return { isValid: false, error: `RUC inválido: ${cedulaRes.error}` };
    }
    const establishment = clean.substring(10, 13);
    if (establishment === '000') {
      return {
        isValid: false,
        error: 'El establecimiento del RUC no puede ser 000',
      };
    }
    const dpa = ECUADOR_DPA[provCode];
    return { isValid: true, province, city: dpa?.city, parish: dpa?.parish };
  }

  // Persona Jurídica Privada (3er dígito = 9)
  if (thirdDigit === 9) {
    const coefficients = [4, 3, 2, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < 9; i++) {
      sum += Number.parseInt(clean.charAt(i), 10) * coefficients[i];
    }
    const remainder = sum % 11;
    const verifier = remainder === 0 ? 0 : 11 - remainder;
    if (verifier !== Number.parseInt(clean.charAt(9), 10)) {
      return {
        isValid: false,
        error: 'Dígito verificador de RUC jurídico incorrecto',
      };
    }
    if (clean.substring(10, 13) === '000') {
      return {
        isValid: false,
        error: 'El establecimiento del RUC no puede ser 000',
      };
    }
    const dpa = ECUADOR_DPA[provCode];
    return { isValid: true, province, city: dpa?.city, parish: dpa?.parish };
  }

  // Entidad Pública (3er dígito = 6)
  if (thirdDigit === 6) {
    const coefficients = [3, 2, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < 8; i++) {
      sum += Number.parseInt(clean.charAt(i), 10) * coefficients[i];
    }
    const remainder = sum % 11;
    const verifier = remainder === 0 ? 0 : 11 - remainder;
    if (verifier !== Number.parseInt(clean.charAt(8), 10)) {
      return {
        isValid: false,
        error: 'Dígito verificador de RUC público incorrecto',
      };
    }
    if (clean.substring(9, 13) === '0000') {
      return {
        isValid: false,
        error: 'El establecimiento del RUC no puede ser 0000',
      };
    }
    const dpa = ECUADOR_DPA[provCode];
    return { isValid: true, province, city: dpa?.city, parish: dpa?.parish };
  }

  return { isValid: false, error: 'Tercer dígito de RUC inválido' };
}

/**
 * Validador unificado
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
      error: 'Una persona jurídica debe registrarse únicamente con RUC.',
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
        error:
          'El RUC de persona jurídica debe corresponder a sociedad privada (3er dígito 9) o entidad pública (3er dígito 6).',
      };
    }
    return rucResult;
  }
  if (normType === 'pasaporte') {
    if (
      cleanNumber.length < 5 ||
      cleanNumber.length > 20 ||
      !/^[a-zA-Z0-9]+$/.test(cleanNumber)
    ) {
      return {
        isValid: false,
        error: 'Pasaporte debe ser alfanumérico entre 5 y 20 caracteres',
      };
    }
    return { isValid: true };
  }

  return {
    isValid: false,
    error: 'Tipo de identificación no soportado (use CEDULA, RUC o PASAPORTE)',
  };
}
