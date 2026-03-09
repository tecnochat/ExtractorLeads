export const CONFIG = {
    // Base search query
    baseUrl: 'https://www.google.com/search?q=',
    site: 'site:linkedin.com/in/',

    // MULTIPLE NICHES for broader targeting
    niches: [
        '"Clinicas Odontologicas"',
        '"Clinica Dental"',
        '"Centro Odontologico"',
        '"Clinica Medica"',
        '"Centro Medico"',
        '"Clinica Estetica"',
        '"Centro de Estetica"',
        '"Spa"',
        '"Salon de Belleza"',
        '"Peluqueria"',
        '"Barberia"',
        '"Clinica Veterinaria"',
        '"Centro Veterinario"',
        '"Fisioterapia"',
        '"Consultorio Psicologico"',
        '"Gimnasio"',
        '"Centro de Yoga"',
        '"Estudio de Pilates"'
    ],

    // Combination of keywords to find decision makers
    jobTitles: [
        'CEO',
        'Director',
        'Gerente',
        'Dueño',
        'Propietario',
        'Fundador',
        'Co-Founder',
        'Socio',
        'Administrador',
        'Jefe',
        'Principal',
        'Manager',
        'Coordinador'
    ],

    // Target Cities/Countries (Comprehensive LATAM List)
    locations: [
        // COLOMBIA
        'Bogotá', 'Medellín', 'Cali', 'Barranquilla', 'Cartagena', 'Cúcuta', 'Bucaramanga', 'Pereira', 'Santa Marta', 'Ibagué',

        // MEXICO
        'Ciudad de México', 'Guadalajara', 'Monterrey', 'Puebla', 'Tijuana', 'León', 'Ciudad Juárez', 'Cancún', 'Mérida', 'San Luis Potosí', 'Querétaro',

        // ARGENTINA
        'Buenos Aires', 'Córdoba', 'Rosario', 'Mendoza', 'La Plata', 'San Miguel de Tucumán', 'Mar del Plata', 'Salta',

        // CHILE
        'Santiago de Chile', 'Valparaíso', 'Concepción', 'La Serena', 'Antofagasta', 'Temuco', 'Viña del Mar',

        // PERU
        'Lima', 'Arequipa', 'Trujillo', 'Chiclayo', 'Piura', 'Cusco',

        // ECUADOR
        'Quito', 'Guayaquil', 'Cuenca', 'Santo Domingo Ecuador',

        // VENEZUELA
        'Caracas', 'Maracaibo', 'Valencia Venezuela', 'Barquisimeto',

        // URUGUAY
        'Montevideo', 'Maldonado',

        // PARAGUAY
        'Asunción', 'Ciudad del Este',

        // BOLIVIA
        'Santa Cruz de la Sierra', 'La Paz', 'Cochabamba',

        // CENTRAL AMERICA
        'Ciudad de Panamá', 'San José Costa Rica', 'Ciudad de Guatemala', 'San Salvador', 'Santo Domingo Republica Dominicana', 'San Juan Puerto Rico'
    ],

    // Settings for "Human" behavior
    settings: {
        resultsPerQuery: 30,
        minDelay: 8000,
        maxDelay: 25000,
        batchSize: 20
    }
};
