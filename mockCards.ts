import { CardSet, PokemonCardItem } from './types';

export const CARD_SETS: CardSet[] = [
  {
    id: '30th-celebration-ptbr',
    namePt: 'Celebração de 30 Anos',
    nameEn: '30th Celebration Set',
  },
  {
    id: 'scarlet-violet-151',
    namePt: 'Escarlate e Violeta — 151',
    nameEn: 'Scarlet & Violet — 151',
  },
  {
    id: 'escuridao-absoluta',
    namePt: 'Escuridão Absoluta (Pitch Black)',
    nameEn: 'Pitch Black',
  },
  {
    id: 'equilibrio-perfeito',
    namePt: 'Megaevolução — Equilíbrio Perfeito',
    nameEn: 'Mega Evolution — Perfect Order',
  },
];

// Taxa base usada no App.tsx para converter os preços do mercado brasileiro em USD base
const BRL_RATE = 5.8;
const brl = (reais: number): number => Number((reais / BRL_RATE).toFixed(4));

const createCardArtUri = (
  slot: number,
  code: string,
  title: string,
  accentColor: string,
  bgStart: string,
  bgEnd: string,
  badgeLabel = '30 ANOS • PT-BR'
): string => {
  const safeTitle = title.replace(/[<>&"]/g, '').slice(0, 22);
  const safeCode = code.replace(/[<>&"]/g, '');
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="240" height="330" viewBox="0 0 240 330">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgStart}" />
          <stop offset="100%" stop-color="${bgEnd}" />
        </linearGradient>
      </defs>
      <rect width="240" height="330" rx="14" fill="url(#g)" />
      <rect x="10" y="10" width="220" height="310" rx="10" fill="none" stroke="${accentColor}" stroke-width="4" />
      <circle cx="120" cy="145" r="54" fill="#FFFFFF" fill-opacity="0.2" stroke="${accentColor}" stroke-width="3" />
      <circle cx="120" cy="145" r="16" fill="${accentColor}" />
      <text x="20" y="40" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#FFFFFF">${safeCode}</text>
      <text x="172" y="40" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="#FDE047">#${slot}</text>
      <text x="120" y="238" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#FFFFFF">${safeTitle}</text>
      <text x="120" y="264" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#E5E7EB">${badgeLabel}</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

interface OfficialEntry {
  code: string;
  namePt: string;
  priceBrl: number;
}

const OFFICIAL_30TH_ENTRIES: OfficialEntry[] = [
  // =========================================================================
  // 1. COLEÇÃO PRINCIPAL (001 a 128 — Comuns, Raras, 30 Pikachus e ex regulares)
  // Faixa: R$ 0,15 – R$ 2,00 (comuns/raras) e R$ 4,00 – R$ 15,00 (ex regulares)
  // =========================================================================
  { code: '001', namePt: 'Exeggcute', priceBrl: 0.50 },
  { code: '002', namePt: 'Exeggutor de Alola', priceBrl: 1.00 },
  { code: '003', namePt: 'Volbeat', priceBrl: 0.40 },
  { code: '004', namePt: 'Illumise', priceBrl: 0.40 },
  { code: '005', namePt: 'Tropius', priceBrl: 0.60 },
  { code: '006', namePt: 'Cherubi', priceBrl: 0.40 },
  { code: '007', namePt: 'Cherrim', priceBrl: 0.75 },
  { code: '008', namePt: 'Vivillon', priceBrl: 1.00 },
  { code: '009', namePt: 'Vulpix', priceBrl: 0.80 },
  { code: '010', namePt: 'Ninetales', priceBrl: 1.50 },
  { code: '011', namePt: 'Moltres', priceBrl: 2.00 },
  { code: '012', namePt: 'Ho-Oh', priceBrl: 2.00 },
  { code: '013', namePt: 'Victini', priceBrl: 1.50 },
  { code: '014', namePt: 'Reshiram', priceBrl: 2.00 },
  { code: '015', namePt: 'Fuecoco ex', priceBrl: 8.50 },
  { code: '016', namePt: 'Slowpoke', priceBrl: 0.60 },
  { code: '017', namePt: 'Lapras', priceBrl: 1.50 },
  { code: '018', namePt: 'Articuno', priceBrl: 2.00 },
  { code: '019', namePt: 'Kyogre', priceBrl: 2.00 },
  { code: '020', namePt: 'Palkia', priceBrl: 2.00 },
  { code: '021', namePt: 'Greninja ex', priceBrl: 12.00 },
  { code: '022', namePt: 'Wishiwashi', priceBrl: 0.50 },
  // 30 Pikachus regulares (023 a 052) — R$ 0,50 a R$ 2,00
  { code: '023', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '024', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '025', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '026', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '027', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '028', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '029', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '030', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '031', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '032', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '033', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '034', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '035', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '036', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '037', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '038', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '039', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '040', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '041', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '042', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '043', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '044', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '045', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '046', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '047', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '048', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '049', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '050', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '051', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '052', namePt: 'Pikachu', priceBrl: 1.50 },
  // Raras Duplas / ex regulares e demais do base set
  { code: '053', namePt: 'Pikachu ex', priceBrl: 14.00 },
  { code: '054', namePt: 'Pikachu ex', priceBrl: 15.00 },
  { code: '055', namePt: 'Zapdos', priceBrl: 2.00 },
  { code: '056', namePt: 'Zekrom', priceBrl: 2.00 },
  { code: '057', namePt: 'Zeraora', priceBrl: 1.50 },
  { code: '058', namePt: 'Toxel', priceBrl: 0.40 },
  { code: '059', namePt: 'Toxtricity', priceBrl: 1.00 },
  { code: '060', namePt: 'Toxtricity', priceBrl: 1.20 },
  { code: '061', namePt: 'Morpeko', priceBrl: 0.80 },
  { code: '062', namePt: 'Miraidon', priceBrl: 2.00 },
  { code: '063', namePt: 'Mewtwo', priceBrl: 2.00 },
  { code: '064', namePt: 'Mewtwo ex', priceBrl: 12.00 },
  { code: '065', namePt: 'Mew', priceBrl: 2.00 },
  { code: '066', namePt: 'Mew ex', priceBrl: 14.00 },
  { code: '067', namePt: 'Marill', priceBrl: 0.60 },
  { code: '068', namePt: 'Azumarill', priceBrl: 1.00 },
  { code: '069', namePt: 'Espeon', priceBrl: 1.80 },
  { code: '070', namePt: 'Espeon ex', priceBrl: 11.00 },
  { code: '071', namePt: 'Sylveon ex', priceBrl: 11.50 },
  { code: '072', namePt: 'Unown', priceBrl: 0.70 },
  { code: '073', namePt: 'Drifloon', priceBrl: 0.50 },
  { code: '074', namePt: 'Cresselia', priceBrl: 1.20 },
  { code: '075', namePt: 'Chandelure', priceBrl: 1.20 },
  { code: '076', namePt: 'Xerneas', priceBrl: 1.80 },
  { code: '077', namePt: 'Comfey', priceBrl: 0.50 },
  { code: '078', namePt: 'Cosmog', priceBrl: 0.60 },
  { code: '079', namePt: 'Cosmoem', priceBrl: 0.80 },
  { code: '080', namePt: 'Lunala', priceBrl: 2.00 },
  { code: '081', namePt: 'Gimmighoul', priceBrl: 0.70 },
  { code: '082', namePt: 'Groudon', priceBrl: 2.00 },
  { code: '083', namePt: 'Lucario', priceBrl: 1.80 },
  { code: '084', namePt: 'Seismitoad', priceBrl: 0.60 },
  { code: '085', namePt: 'Lycanroc', priceBrl: 1.00 },
  { code: '086', namePt: 'Koraidon', priceBrl: 2.00 },
  { code: '087', namePt: 'Nidoran♀', priceBrl: 0.35 },
  { code: '088', namePt: 'Nidorina', priceBrl: 0.50 },
  { code: '089', namePt: 'Meowth de Alola', priceBrl: 0.80 },
  { code: '090', namePt: 'Gengar ex', priceBrl: 13.50 },
  { code: '091', namePt: 'Umbreon', priceBrl: 2.00 },
  { code: '092', namePt: 'Umbreon ex', priceBrl: 15.00 },
  { code: '093', namePt: 'Murkrow', priceBrl: 0.40 },
  { code: '094', namePt: 'Scraggy', priceBrl: 0.40 },
  { code: '095', namePt: 'Zorua', priceBrl: 0.60 },
  { code: '096', namePt: 'Zoroark', priceBrl: 1.20 },
  { code: '097', namePt: 'Deino', priceBrl: 0.40 },
  { code: '098', namePt: 'Zweilous', priceBrl: 0.60 },
  { code: '099', namePt: 'Hydreigon', priceBrl: 1.50 },
  { code: '100', namePt: 'Yveltal', priceBrl: 1.80 },
  { code: '101', namePt: 'Meowth de Galar', priceBrl: 0.70 },
  { code: '102', namePt: 'Jirachi ex', priceBrl: 9.50 },
  { code: '103', namePt: 'Dialga', priceBrl: 2.00 },
  { code: '104', namePt: 'Ferrothorn', priceBrl: 0.50 },
  { code: '105', namePt: 'Solgaleo', priceBrl: 2.00 },
  { code: '106', namePt: 'Zacian', priceBrl: 1.80 },
  { code: '107', namePt: 'Zamazenta', priceBrl: 1.80 },
  { code: '108', namePt: 'Gholdengo', priceBrl: 1.50 },
  { code: '109', namePt: 'Salamence ex', priceBrl: 10.00 },
  { code: '110', namePt: 'Jangmo-o', priceBrl: 0.40 },
  { code: '111', namePt: 'Hakamo-o', priceBrl: 0.60 },
  { code: '112', namePt: 'Kommo-o', priceBrl: 1.20 },
  { code: '113', namePt: 'Meowth', priceBrl: 0.80 },
  { code: '114', namePt: 'Kangaskhan', priceBrl: 0.90 },
  { code: '115', namePt: 'Ditto', priceBrl: 1.50 },
  { code: '116', namePt: 'Eevee', priceBrl: 1.50 },
  { code: '117', namePt: 'Eevee', priceBrl: 1.50 },
  { code: '118', namePt: 'Eevee', priceBrl: 1.50 },
  { code: '119', namePt: 'Snorlax', priceBrl: 1.80 },
  { code: '120', namePt: 'Igglybuff', priceBrl: 0.50 },
  { code: '121', namePt: 'Lugia', priceBrl: 2.00 },
  { code: '122', namePt: 'Zorua de Hisui', priceBrl: 0.80 },
  { code: '123', namePt: 'Zoroark de Hisui', priceBrl: 1.40 },
  { code: '124', namePt: 'Minior', priceBrl: 0.70 },
  { code: '125', namePt: 'Maushold', priceBrl: 1.00 },
  { code: '126', namePt: 'Poké Tablet', priceBrl: 0.50 },
  { code: '127', namePt: 'Substituição', priceBrl: 0.50 },
  { code: '128', namePt: 'Ultra Bola', priceBrl: 0.90 },

  // =========================================================================
  // 2. ILUSTRAÇÕES RARAS (129 a 146) — Faixa: R$ 7,00 a R$ 35,00
  // =========================================================================
  { code: '129', namePt: 'Exeggutor de Alola', priceBrl: 14.00 },
  { code: '130', namePt: 'Moltres', priceBrl: 28.00 },
  { code: '131', namePt: 'Lapras', priceBrl: 22.00 },
  { code: '132', namePt: 'Articuno', priceBrl: 30.00 },
  { code: '133', namePt: 'Zapdos', priceBrl: 28.00 },
  { code: '134', namePt: 'Toxtricity', priceBrl: 12.00 },
  { code: '135', namePt: 'Morpeko', priceBrl: 15.00 },
  { code: '136', namePt: 'Drifloon', priceBrl: 14.00 },
  { code: '137', namePt: 'Chandelure', priceBrl: 16.00 },
  { code: '138', namePt: 'Lycanroc', priceBrl: 15.00 },
  { code: '139', namePt: 'Meowth de Alola', priceBrl: 18.00 },
  { code: '140', namePt: 'Scraggy', priceBrl: 10.00 },
  { code: '141', namePt: 'Meowth de Galar', priceBrl: 16.00 },
  { code: '142', namePt: 'Gholdengo', priceBrl: 24.00 },
  { code: '143', namePt: 'Kommo-o', priceBrl: 14.00 },
  { code: '144', namePt: 'Meowth', priceBrl: 19.00 },
  { code: '145', namePt: 'Zorua de Hisui', priceBrl: 20.00 },
  { code: '146', namePt: 'Maushold', priceBrl: 22.00 },

  // =========================================================================
  // 3. ILUSTRAÇÕES RARAS ESPECIAIS E RARAS FUTURISTAS (147 a 158)
  // Faixa: R$ 200,00 a R$ 300,00 cada
  // =========================================================================
  { code: '147', namePt: 'Fuecoco ex', priceBrl: 210.00 },
  { code: '148', namePt: 'Greninja ex', priceBrl: 260.00 },
  { code: '149', namePt: 'Pikachu ex', priceBrl: 285.00 },
  { code: '150', namePt: 'Pikachu ex', priceBrl: 295.00 },
  { code: '151', namePt: 'Mewtwo ex', priceBrl: 265.00 },
  { code: '152', namePt: 'Mew ex', priceBrl: 275.00 },
  { code: '153', namePt: 'Sylveon ex', priceBrl: 250.00 },
  { code: '154', namePt: 'Gengar ex', priceBrl: 270.00 },
  { code: '155', namePt: 'Jirachi ex', priceBrl: 220.00 },
  { code: '156', namePt: 'Salamence ex', priceBrl: 215.00 },
  { code: '157', namePt: 'Mewtwo ex', priceBrl: 280.00 },
  { code: '158', namePt: 'Mew ex', priceBrl: 290.00 },

  // =========================================================================
  // 4. COLEÇÃO CLÁSSICA (30 cartas — 30C-C) — Valores médios de mercado no BR
  // =========================================================================
  { code: 'C 58', namePt: 'Pikachu (058/30)', priceBrl: 175.00 },
  { code: 'C 4', namePt: 'Charizard (004/30)', priceBrl: 1095.00 },
  { code: 'C 18', namePt: 'Misty (018/30)', priceBrl: 80.00 },
  { code: 'C 69', namePt: 'Jigglypuff da Érica (069/30)', priceBrl: 71.00 },
  { code: 'C 25', namePt: 'Sneasel (025/30)', priceBrl: 55.00 },
  { code: 'C 106', namePt: 'Celebi Luminescente (106c/30)', priceBrl: 170.00 },
  { code: 'C 149', namePt: 'Lugia (149/30)', priceBrl: 675.00 },
  { code: 'C 5', namePt: 'Delcatty (005/30)', priceBrl: 43.00 },
  { code: 'C 19', namePt: 'Tyranitar Sombrio (019/30)', priceBrl: 65.00 },
  { code: 'C 108', namePt: 'Scizor ex (108/30)', priceBrl: 55.00 },
  { code: 'C 11', namePt: 'Metagross δ (011/30)', priceBrl: 60.00 },
  { code: 'C 106B', namePt: 'Palkia LV.X (106/30)', priceBrl: 128.00 },
  { code: 'C 43', namePt: 'Uxie (043/30)', priceBrl: 50.00 },
  { code: 'C 47', namePt: 'Crobat G (047/30)', priceBrl: 47.00 },
  { code: 'C 94', namePt: 'Gengar (094/30)', priceBrl: 300.00 },
  { code: 'C 99', namePt: 'Darkrai & Cresselia LENDA (099/30)', priceBrl: 115.00 },
  { code: 'C 100', namePt: 'Darkrai & Cresselia LENDA (100/30)', priceBrl: 115.00 },
  { code: 'C 101', namePt: 'N (101/30)', priceBrl: 155.00 },
  { code: 'C 85', namePt: 'Rayquaza-EX (085/30)', priceBrl: 117.00 },
  { code: 'C 11B', namePt: 'Genesect-EX (011b/30)', priceBrl: 74.00 },
  { code: 'C 106C', namePt: 'M Gardevoir-EX (106b/30)', priceBrl: 107.00 },
  { code: 'C 41', namePt: 'Greninja TURBO (041/30)', priceBrl: 100.00 },
  { code: 'C 89', namePt: 'Solgaleo-GX (089/30)', priceBrl: 60.00 },
  { code: 'C 57', namePt: 'Buzzwole-GX (057/30)', priceBrl: 38.00 },
  { code: 'C 33', namePt: 'Pikachu e Zekrom-GX (033/30)', priceBrl: 230.00 },
  { code: 'C 138', namePt: 'Zacian V (138/30)', priceBrl: 55.00 },
  { code: 'C 50', namePt: 'Raikou (050/30)', priceBrl: 100.00 },
  { code: 'C 114', namePt: 'Mew-VMAX (114/30)', priceBrl: 145.00 },
  { code: 'C 123', namePt: 'Arceus V-ASTRO (123/30)', priceBrl: 245.00 },
  { code: 'C 203', namePt: 'Magikarp (203/30)', priceBrl: 410.00 },

  // =========================================================================
  // 5. ENERGIAS BÁSICAS (009 a 016)
  // =========================================================================
  { code: '009', namePt: 'Energia Básica', priceBrl: 0.50 },
  { code: '010', namePt: 'Energia Básica', priceBrl: 0.50 },
  { code: '011', namePt: 'Energia Básica', priceBrl: 0.50 },
  { code: '012', namePt: 'Energia Básica', priceBrl: 0.50 },
  { code: '013', namePt: 'Energia Básica', priceBrl: 0.50 },
  { code: '014', namePt: 'Energia Básica', priceBrl: 0.50 },
  { code: '015', namePt: 'Energia Básica', priceBrl: 0.50 },
  { code: '016', namePt: 'Energia Básica', priceBrl: 0.50 },
];

const OFFICIAL_PITCH_BLACK_ENTRIES: OfficialEntry[] = [
  // Base Set (001 a 084)
  { code: '001', namePt: 'Tropius', priceBrl: 0.50 },
  { code: '002', namePt: 'Grubbin', priceBrl: 0.45 },
  { code: '003', namePt: 'Fomantis', priceBrl: 0.50 },
  { code: '004', namePt: 'Lurantis ex', priceBrl: 3.50 },
  { code: '005', namePt: 'Poltchageist', priceBrl: 0.50 },
  { code: '006', namePt: 'Sinistcha', priceBrl: 0.85 },
  { code: '007', namePt: 'Heatran', priceBrl: 1.20 },
  { code: '008', namePt: 'Mega Delphox ex', priceBrl: 4.50 },
  { code: '009', namePt: 'Sizzlipede', priceBrl: 0.40 },
  { code: '010', namePt: 'Centiskorch', priceBrl: 0.85 },
  { code: '011', namePt: 'Charcadet', priceBrl: 0.55 },
  { code: '012', namePt: 'Armarouge', priceBrl: 1.20 },
  { code: '013', namePt: 'Goldeen', priceBrl: 0.45 },
  { code: '014', namePt: 'Seaking', priceBrl: 0.80 },
  { code: '015', namePt: 'Wailmer', priceBrl: 0.50 },
  { code: '016', namePt: 'Wailord ex', priceBrl: 3.80 },
  { code: '017', namePt: 'Relicanth', priceBrl: 0.85 },
  { code: '018', namePt: 'Popplio', priceBrl: 0.50 },
  { code: '019', namePt: 'Brionne', priceBrl: 0.80 },
  { code: '020', namePt: 'Primarina', priceBrl: 1.20 },
  { code: '021', namePt: 'Finizen', priceBrl: 0.45 },
  { code: '022', namePt: 'Palafin', priceBrl: 0.90 },
  { code: '023', namePt: 'Electrike', priceBrl: 0.45 },
  { code: '024', namePt: 'Manectric', priceBrl: 0.85 },
  { code: '025', namePt: 'Charjabug', priceBrl: 0.50 },
  { code: '026', namePt: 'Vikavolt', priceBrl: 0.90 },
  { code: '027', namePt: 'Mega Zeraora ex', priceBrl: 7.50 },
  { code: '028', namePt: 'Miraidon', priceBrl: 1.60 },
  { code: '029', namePt: 'Slowpoke', priceBrl: 0.50 },
  { code: '030', namePt: 'Slowbro', priceBrl: 0.90 },
  { code: '031', namePt: 'Mega Slowbro ex', priceBrl: 4.50 },
  { code: '032', namePt: 'Jynx', priceBrl: 0.85 },
  { code: '033', namePt: 'Shuppet', priceBrl: 0.45 },
  { code: '034', namePt: 'Banette', priceBrl: 0.85 },
  { code: '035', namePt: 'Spiritomb', priceBrl: 0.90 },
  { code: '036', namePt: 'Litwick', priceBrl: 0.50 },
  { code: '037', namePt: 'Lampent', priceBrl: 0.85 },
  { code: '038', namePt: 'Mega Chandelure ex', priceBrl: 6.00 },
  { code: '039', namePt: 'Dhelmise', priceBrl: 0.90 },
  { code: '040', namePt: 'Marshadow', priceBrl: 1.30 },
  { code: '041', namePt: 'Annihilape', priceBrl: 1.40 },
  { code: '042', namePt: 'Mankey', priceBrl: 0.45 },
  { code: '043', namePt: 'Primeape', priceBrl: 0.80 },
  { code: '044', namePt: 'Cranidos', priceBrl: 0.50 },
  { code: '045', namePt: 'Rampardos ex', priceBrl: 3.60 },
  { code: '046', namePt: 'Drilbur', priceBrl: 0.45 },
  { code: '047', namePt: 'Koraidon', priceBrl: 1.60 },
  { code: '048', namePt: 'Mega Darkrai ex', priceBrl: 9.00 },
  { code: '049', namePt: 'Vullaby', priceBrl: 0.45 },
  { code: '050', namePt: 'Mandibuzz', priceBrl: 0.85 },
  { code: '051', namePt: 'Inkay', priceBrl: 0.45 },
  { code: '052', namePt: 'Malamar', priceBrl: 0.85 },
  { code: '053', namePt: 'Nickit', priceBrl: 0.45 },
  { code: '054', namePt: 'Thievul', priceBrl: 0.85 },
  { code: '055', namePt: 'Morpeko ex', priceBrl: 3.50 },
  { code: '056', namePt: 'Zarude', priceBrl: 1.30 },
  { code: '057', namePt: 'Maschiff', priceBrl: 0.45 },
  { code: '058', namePt: 'Mabosstiff', priceBrl: 0.85 },
  { code: '059', namePt: 'Chi-Yu', priceBrl: 1.60 },
  { code: '060', namePt: 'Skarmory', priceBrl: 0.85 },
  { code: '061', namePt: 'Shieldon', priceBrl: 0.50 },
  { code: '062', namePt: 'Bastiodon', priceBrl: 0.90 },
  { code: '063', namePt: 'Bronzor', priceBrl: 0.45 },
  { code: '064', namePt: 'Bronzong', priceBrl: 0.85 },
  { code: '065', namePt: 'Mega Excadrill ex', priceBrl: 5.50 },
  { code: '066', namePt: 'Pikipek', priceBrl: 0.45 },
  { code: '067', namePt: 'Trumbeak', priceBrl: 0.55 },
  { code: '068', namePt: 'Toucannon', priceBrl: 0.85 },
  { code: '069', namePt: 'Tipo Nulo', priceBrl: 0.90 },
  { code: '070', namePt: 'Silvally', priceBrl: 1.40 },
  { code: '071', namePt: 'Bombirdier', priceBrl: 0.85 },
  { code: '072', namePt: 'Fóssil Armadura Arcaico', priceBrl: 0.50 },
  { code: '073', namePt: 'Fóssil Crânio Arcaico', priceBrl: 0.50 },
  { code: '074', namePt: 'Distintivo de Recomeço', priceBrl: 0.90 },
  { code: '075', namePt: 'Sino Sombrio', priceBrl: 0.90 },
  { code: '076', namePt: 'Pedreira de Fóssil', priceBrl: 0.90 },
  { code: '077', namePt: 'Batalha Decisiva do Gladio', priceBrl: 1.20 },
  { code: '078', namePt: 'Clarita', priceBrl: 1.20 },
  { code: '079', namePt: 'Jett', priceBrl: 0.90 },
  { code: '080', namePt: 'Vitalidade da Misty', priceBrl: 1.00 },
  { code: '081', namePt: 'Recruta do Clã Corrosão', priceBrl: 0.90 },
  { code: '082', namePt: 'Bombona', priceBrl: 0.90 },
  { code: '083', namePt: 'Energia Sombria', priceBrl: 1.20 },
  { code: '084', namePt: 'Energia Voltaica', priceBrl: 1.20 },

  // Secretas / Raras Especiais (085 a 120)
  { code: '085', namePt: 'Fomantis (IR)', priceBrl: 14.00 },
  { code: '086', namePt: 'Armarouge (IR)', priceBrl: 16.00 },
  { code: '087', namePt: 'Goldeen (IR)', priceBrl: 18.00 },
  { code: '088', namePt: 'Primarina (IR)', priceBrl: 17.00 },
  { code: '089', namePt: 'Manectric (IR)', priceBrl: 12.00 },
  { code: '090', namePt: 'Slowbro (IR)', priceBrl: 22.00 },
  { code: '091', namePt: 'Dhelmise (IR)', priceBrl: 14.00 },
  { code: '092', namePt: 'Thievul (IR)', priceBrl: 15.00 },
  { code: '093', namePt: 'Bastiodon (IR)', priceBrl: 28.00 },
  { code: '094', namePt: 'Toucannon (IR)', priceBrl: 16.00 },
  { code: '095', namePt: 'Silvally (IR)', priceBrl: 32.00 },
  { code: '096', namePt: 'Lurantis ex (UR)', priceBrl: 18.00 },
  { code: '097', namePt: 'Wailord ex (UR)', priceBrl: 18.00 },
  { code: '098', namePt: 'Mega Zeraora ex (UR)', priceBrl: 22.00 },
  { code: '099', namePt: 'Mega Chandelure ex (UR)', priceBrl: 20.00 },
  { code: '100', namePt: 'Rampardos ex (UR)', priceBrl: 18.00 },
  { code: '101', namePt: 'Mega Darkrai ex (UR)', priceBrl: 26.00 },
  { code: '102', namePt: 'Morpeko ex (UR)', priceBrl: 18.00 },
  { code: '103', namePt: 'Mega Excadrill ex (UR)', priceBrl: 24.00 },
  { code: '104', namePt: 'Bracelete Bravio (UR)', priceBrl: 18.00 },
  { code: '105', namePt: 'Martelo Esmagador (UR)', priceBrl: 18.00 },
  { code: '106', namePt: 'Sino Sombrio (UR)', priceBrl: 16.00 },
  { code: '107', namePt: 'Substituição de Energia (UR)', priceBrl: 16.00 },
  { code: '108', namePt: 'Batalha Decisiva do Gladio (UR)', priceBrl: 14.00 },
  { code: '109', namePt: 'Clarita (UR)', priceBrl: 42.00 },
  { code: '110', namePt: 'Defensor Férreo (UR)', priceBrl: 15.00 },
  { code: '111', namePt: 'Vitalidade da Misty (UR)', priceBrl: 52.00 },
  { code: '112', namePt: 'Recruta do Clã Corrosão (UR)', priceBrl: 15.00 },
  { code: '113', namePt: 'Bombona (UR)', priceBrl: 15.00 },
  { code: '114', namePt: 'Mega Zeraora ex (SIR)', priceBrl: 119.50 },
  { code: '115', namePt: 'Mega Chandelure ex (SIR)', priceBrl: 115.00 },
  { code: '116', namePt: 'Mega Darkrai ex (SIR)', priceBrl: 420.00 },
  { code: '117', namePt: 'Morpeko ex (SIR)', priceBrl: 124.95 },
  { code: '118', namePt: 'Batalha Decisiva do Gladio (SIR)', priceBrl: 98.00 },
  { code: '119', namePt: 'Clarita (SIR)', priceBrl: 117.50 },
  { code: '120', namePt: 'Mega Darkrai ex (HR)', priceBrl: 435.00 },
];

// =========================================================================
// ME03 — Megaevolução — Equilíbrio Perfeito (124 cartas)
// =========================================================================
const OFFICIAL_PERFECT_ORDER_ENTRIES: OfficialEntry[] = [
  { code: '001', namePt: 'Spinarak', priceBrl: 0.40 },
  { code: '002', namePt: 'Ariados', priceBrl: 0.75 },
  { code: '003', namePt: 'Shaymin', priceBrl: 1.30 },
  { code: '004', namePt: 'Snivy', priceBrl: 0.45 },
  { code: '005', namePt: 'Servine', priceBrl: 0.65 },
  { code: '006', namePt: 'Serperior', priceBrl: 1.20 },
  { code: '007', namePt: 'Scatterbug', priceBrl: 0.40 },
  { code: '008', namePt: 'Spewpa', priceBrl: 0.50 },
  { code: '009', namePt: 'Vivillon', priceBrl: 1.00 },
  { code: '010', namePt: 'Rowlet', priceBrl: 0.50 },
  { code: '011', namePt: 'Dartrix', priceBrl: 0.70 },
  { code: '012', namePt: 'Decidueye ex', priceBrl: 4.50 },
  { code: '013', namePt: 'Fletchinder', priceBrl: 0.50 },
  { code: '014', namePt: 'Talonflame', priceBrl: 1.00 },
  { code: '015', namePt: 'Salandit', priceBrl: 0.45 },
  { code: '016', namePt: 'Salazzle ex', priceBrl: 4.00 },
  { code: '017', namePt: 'Turtonator', priceBrl: 0.90 },
  { code: '018', namePt: 'Seel', priceBrl: 0.45 },
  { code: '019', namePt: 'Dewgong', priceBrl: 0.85 },
  { code: '020', namePt: 'Staryu', priceBrl: 0.50 },
  { code: '021', namePt: 'Mega Starmie ex', priceBrl: 8.50 },
  { code: '022', namePt: 'Lapras ex', priceBrl: 4.80 },
  { code: '023', namePt: 'Amaura', priceBrl: 0.50 },
  { code: '024', namePt: 'Aurorus', priceBrl: 1.10 },
  { code: '025', namePt: 'Volcanion', priceBrl: 1.40 },
  { code: '026', namePt: 'Shinx', priceBrl: 0.45 },
  { code: '027', namePt: 'Luxio', priceBrl: 0.65 },
  { code: '028', namePt: 'Luxray', priceBrl: 1.20 },
  { code: '029', namePt: 'Dedenne', priceBrl: 0.75 },
  { code: '030', namePt: 'Clefairy', priceBrl: 0.70 },
  { code: '031', namePt: 'Mega Clefable ex', priceBrl: 9.00 },
  { code: '032', namePt: 'Mawile', priceBrl: 0.75 },
  { code: '033', namePt: 'Espurr', priceBrl: 0.45 },
  { code: '034', namePt: 'Meowstic', priceBrl: 0.85 },
  { code: '035', namePt: 'Spritzee', priceBrl: 0.45 },
  { code: '036', namePt: 'Aromatisse', priceBrl: 0.85 },
  { code: '037', namePt: 'Nosepass', priceBrl: 0.45 },
  { code: '038', namePt: 'Probopass', priceBrl: 0.85 },
  { code: '039', namePt: 'Hippopotas', priceBrl: 0.45 },
  { code: '040', namePt: 'Hippowdon', priceBrl: 0.90 },
  { code: '041', namePt: 'Landorus', priceBrl: 1.50 },
  { code: '042', namePt: 'Binacle', priceBrl: 0.45 },
  { code: '043', namePt: 'Barbaracle', priceBrl: 0.90 },
  { code: '044', namePt: 'Tyrunt', priceBrl: 0.50 },
  { code: '045', namePt: 'Tyrantrum', priceBrl: 1.10 },
  { code: '046', namePt: 'Hawlucha', priceBrl: 0.80 },
  { code: '047', namePt: 'Mega Zygarde ex', priceBrl: 11.00 },
  { code: '048', namePt: 'Gastly', priceBrl: 0.65 },
  { code: '049', namePt: 'Haunter', priceBrl: 0.90 },
  { code: '050', namePt: 'Gengar', priceBrl: 1.80 },
  { code: '051', namePt: 'Skorupi', priceBrl: 0.45 },
  { code: '052', namePt: 'Drapion', priceBrl: 0.90 },
  { code: '053', namePt: 'Yveltal ex', priceBrl: 5.50 },
  { code: '054', namePt: 'Chien-Pao', priceBrl: 1.50 },
  { code: '055', namePt: 'Mega Skarmory ex', priceBrl: 7.50 },
  { code: '056', namePt: 'Honedge', priceBrl: 0.45 },
  { code: '057', namePt: 'Doublade', priceBrl: 0.70 },
  { code: '058', namePt: 'Aegislash', priceBrl: 1.20 },
  { code: '059', namePt: 'Klefki', priceBrl: 0.75 },
  { code: '060', namePt: 'Rattata', priceBrl: 0.40 },
  { code: '061', namePt: 'Raticate', priceBrl: 0.75 },
  { code: '062', namePt: 'Meowth ex', priceBrl: 4.50 },
  { code: '063', namePt: 'Snorlax', priceBrl: 1.50 },
  { code: '064', namePt: 'Bunnelby', priceBrl: 0.40 },
  { code: '065', namePt: 'Diggersby', priceBrl: 0.80 },
  { code: '066', namePt: 'Fletchling', priceBrl: 0.40 },
  { code: '067', namePt: 'Furfrou', priceBrl: 0.75 },
  { code: '068', namePt: 'Fóssil de Mandíbula Arcaico', priceBrl: 0.50 },
  { code: '069', namePt: 'Fóssil de Vela Arcaico', priceBrl: 0.50 },
  { code: '070', namePt: 'Núcleo de Memória', priceBrl: 0.90 },
  { code: '071', namePt: 'Martelo Esmagador', priceBrl: 0.90 },
  { code: '072', namePt: 'Busca de Energia', priceBrl: 0.70 },
  { code: '073', namePt: 'Mata-Energia', priceBrl: 0.90 },
  { code: '074', namePt: 'Pá de Cavar', priceBrl: 0.90 },
  { code: '075', namePt: 'Jaci', priceBrl: 1.10 },
  { code: '076', namePt: 'Juiz', priceBrl: 1.00 },
  { code: '077', namePt: 'Cidade de Lumiose', priceBrl: 0.90 },
  { code: '078', namePt: 'Crepe de Lumiose', priceBrl: 0.90 },
  { code: '079', namePt: 'Naveen', priceBrl: 0.90 },
  { code: '080', namePt: 'Poké Bola', priceBrl: 0.60 },
  { code: '081', namePt: 'Poké Tablet', priceBrl: 0.70 },
  { code: '082', namePt: 'Pegador de Pokémon', priceBrl: 0.90 },
  { code: '083', namePt: 'Poção', priceBrl: 0.50 },
  { code: '084', namePt: 'Encorajamento da Rose', priceBrl: 1.00 },
  { code: '085', namePt: 'Tarragon', priceBrl: 0.90 },
  { code: '086', namePt: 'Energia Crescente', priceBrl: 1.10 },
  { code: '087', namePt: 'Energia Rochosa', priceBrl: 1.10 },
  { code: '088', namePt: 'Energia Telepática', priceBrl: 1.10 },
  // Ilustrações Raras (089 a 099) e Raras Ultra (100 a 117)
  { code: '089', namePt: 'Spewpa (IR)', priceBrl: 14.00 },
  { code: '090', namePt: 'Rowlet (IR)', priceBrl: 20.00 },
  { code: '091', namePt: 'Talonflame (IR)', priceBrl: 16.00 },
  { code: '092', namePt: 'Aurorus (IR)', priceBrl: 17.00 },
  { code: '093', namePt: 'Dedenne (IR)', priceBrl: 16.00 },
  { code: '094', namePt: 'Clefairy (IR)', priceBrl: 22.00 },
  { code: '095', namePt: 'Espurr (IR)', priceBrl: 15.00 },
  { code: '096', namePt: 'Probopass (IR)', priceBrl: 14.00 },
  { code: '097', namePt: 'Drapion (IR)', priceBrl: 15.00 },
  { code: '098', namePt: 'Doublade (IR)', priceBrl: 16.00 },
  { code: '099', namePt: 'Raticate (IR)', priceBrl: 14.00 },
  { code: '100', namePt: 'Decidueye ex (UR)', priceBrl: 19.00 },
  { code: '101', namePt: 'Salazzle ex (UR)', priceBrl: 18.00 },
  { code: '102', namePt: 'Mega Starmie ex (UR)', priceBrl: 26.00 },
  { code: '103', namePt: 'Mega Clefable ex (UR)', priceBrl: 25.00 },
  { code: '104', namePt: 'Mega Zygarde ex (UR)', priceBrl: 32.00 },
  { code: '105', namePt: 'Yveltal ex (UR)', priceBrl: 22.00 },
  { code: '106', namePt: 'Mega Skarmory ex (UR)', priceBrl: 24.00 },
  { code: '107', namePt: 'Meowth ex (UR)', priceBrl: 22.00 },
  { code: '108', namePt: 'Reciclador de Energia (UR)', priceBrl: 16.00 },
  { code: '109', namePt: 'Floresta da Vitalidade (UR)', priceBrl: 16.00 },
  { code: '110', namePt: 'Jaci (UR)', priceBrl: 20.00 },
  { code: '111', namePt: 'Cidade de Lumiose (UR)', priceBrl: 16.00 },
  { code: '112', namePt: 'Naveen (UR)', priceBrl: 18.00 },
  { code: '113', namePt: 'Poké Tablet (UR)', priceBrl: 16.00 },
  { code: '114', namePt: 'Encorajamento da Rose (UR)', priceBrl: 20.00 },
  { code: '115', namePt: 'Cinza Sagrada (UR)', priceBrl: 16.00 },
  { code: '116', namePt: 'Tarragon (UR)', priceBrl: 18.00 },
  { code: '117', namePt: 'Fragmento Encantado (UR)', priceBrl: 16.00 },
  // Ilustrações Raras Especiais (118 a 123) e Mega Rara Hiper (124)
  { code: '118', namePt: 'Mega Starmie ex (SIR)', priceBrl: 240.00 },
  { code: '119', namePt: 'Mega Clefable ex (SIR)', priceBrl: 180.00 },
  { code: '120', namePt: 'Mega Zygarde ex (SIR)', priceBrl: 290.00 },
  { code: '121', namePt: 'Meowth ex (SIR)', priceBrl: 160.00 },
  { code: '122', namePt: 'Jaci (SIR)', priceBrl: 130.00 },
  { code: '123', namePt: 'Encorajamento da Rose (SIR)', priceBrl: 135.00 },
  { code: '124', namePt: 'Mega Zygarde ex (HR)', priceBrl: 380.00 },
];

const THIRTY_YEARS_CARDS: PokemonCardItem[] = OFFICIAL_30TH_ENTRIES.map((item, idx) => {
  const slot = idx + 1;
  const displayCode = item.code.replace(/B$|C$/, '');
  const isClassic = item.code.startsWith('C ');

  return {
    id: `30y-${slot}-${item.code.replace(/\s+/g, '-')}`,
    setId: '30th-celebration-ptbr',
    albumSlot: slot,
    cardCode: displayCode,
    cardNumber: isClassic ? displayCode : `${displayCode}/158`,
    namePt: item.namePt,
    nameEn: item.namePt,
    imageUrl: createCardArtUri(
      slot,
      displayCode,
      item.namePt,
      isClassic ? '#FBBF24' : '#38BDF8',
      isClassic ? '#451A03' : '#0F172A',
      isClassic ? '#92400E' : '#1E3A8A',
      '30 ANOS • PT-BR'
    ),
    priceUsd: brl(item.priceBrl),
    owned: false,
    quantity: 0,
  };
});

const SET_151_CARDS: PokemonCardItem[] = Array.from({ length: 18 }, (_, index) => {
  const slot = index + 1;
  const formattedNum = String(slot).padStart(3, '0');
  const namePt = `Carta 151 #${slot}`;

  return {
    id: `151-${slot}`,
    setId: 'scarlet-violet-151',
    albumSlot: slot,
    cardCode: formattedNum,
    cardNumber: `${formattedNum}/018`,
    namePt,
    nameEn: `151 Card #${slot}`,
    imageUrl: createCardArtUri(
      slot,
      formattedNum,
      namePt,
      '#F472B6',
      '#312E81',
      '#4338CA',
      '151 • PT-BR'
    ),
    priceUsd: Number((1.8 + slot * 1.15).toFixed(2)),
    owned: slot <= 3,
    quantity: slot <= 3 ? 1 : 0,
  };
});

const PITCH_BLACK_CARDS: PokemonCardItem[] = OFFICIAL_PITCH_BLACK_ENTRIES.map((item, idx) => {
  const slot = idx + 1;
  const isSecret = slot > 84;

  return {
    id: `pbl-${slot}-${item.code}`,
    setId: 'escuridao-absoluta',
    albumSlot: slot,
    cardCode: item.code,
    cardNumber: `${item.code}/084`,
    namePt: item.namePt,
    nameEn: item.namePt,
    imageUrl: createCardArtUri(
      slot,
      `${item.code}/084`,
      item.namePt,
      isSecret ? '#C084FC' : '#38BDF8',
      isSecret ? '#1E1B4B' : '#090D16',
      isSecret ? '#581C87' : '#1E293B',
      'ESCURIDÃO ABSOLUTA'
    ),
    priceUsd: brl(item.priceBrl),
    owned: false,
    quantity: 0,
  };
});

const PERFECT_ORDER_CARDS: PokemonCardItem[] = OFFICIAL_PERFECT_ORDER_ENTRIES.map(
  (item, idx) => {
    const slot = idx + 1;
    const isHyper = slot === 124;
    const isSpecial = slot >= 118 && slot <= 123;
    const isRareArt = slot >= 89 && slot <= 117;

    const accentColor = isHyper
      ? '#FACC15'
      : isSpecial
      ? '#F472B6'
      : isRareArt
      ? '#38BDF8'
      : '#34D399';

    const bgStart = isHyper
      ? '#451A03'
      : isSpecial
      ? '#312E81'
      : isRareArt
      ? '#0F172A'
      : '#064E3B';

    const bgEnd = isHyper
      ? '#92400E'
      : isSpecial
      ? '#6D28D9'
      : isRareArt
      ? '#1E3A8A'
      : '#1E293B';

    return {
      id: `po-${slot}-${item.code}`,
      setId: 'equilibrio-perfeito',
      albumSlot: slot,
      cardCode: item.code,
      cardNumber: `${item.code}/124`,
      namePt: item.namePt,
      nameEn: item.namePt,
      imageUrl: createCardArtUri(
        slot,
        `${item.code}/124`,
        item.namePt,
        accentColor,
        bgStart,
        bgEnd,
        'EQUILÍBRIO PERFEITO'
      ),
      priceUsd: brl(item.priceBrl),
      owned: false,
      quantity: 0,
    };
  }
);

export const INITIAL_CARDS: PokemonCardItem[] = [
  ...THIRTY_YEARS_CARDS,
  ...SET_151_CARDS,
  ...PITCH_BLACK_CARDS,
  ...PERFECT_ORDER_CARDS,
];