import { CardSet, PokemonCardItem } from './types';

export const CARD_SETS: CardSet[] = [
  {
    id: '30th-celebration-ptbr',
    namePt: 'Celebração de 30 Anos',
    nameEn: '30th Celebration Set',
  },
  /* Coleções pausadas — remova este comentário para reativar.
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
  {
    id: 'herois-excelsos',
    namePt: 'Megaevolução — Heróis Excelsos',
    nameEn: 'Mega Evolution — Ascended Heroes',
  },
  {
    id: 'fogo-fantasmagorico',
    namePt: 'Megaevolução — Fogo Fantasmagórico',
    nameEn: 'Mega Evolution — Phantasmal Flames',
  },
  {
    id: 'megaevolucao-me01',
    namePt: 'Megaevolução',
    nameEn: 'Mega Evolution',
  },
  {
    id: 'caos-ascendente-me04',
    namePt: 'Megaevolução — Caos Ascendente',
    nameEn: 'Mega Evolution — Ascendant Chaos',
  },
  */
];

// Taxa base usada no App.tsx para converter os preços do mercado brasileiro em USD base
export const BRL_RATE = 5.8;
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
  // Valores de referência: menor preço BR anunciado (Zukan/MYPCards), consulta 24/12/2026.
  // Coleções 30C e 30C-C: https://www.zukan.com.br/sets/30C e https://www.zukan.com.br/sets/30CC
  // Não é preço oficial, cotação em tempo real nem garantia de venda; condições variam.
  // Energias básicas mantêm os valores anteriores, sem cotação equivalente nesta consulta.
  // =========================================================================
  // 1. COLEÇÃO PRINCIPAL (001 a 128 — Comuns, Raras, 30 Pikachus e ex regulares)
  // =========================================================================
  { code: '001', namePt: 'Exeggcute', priceBrl: 0.10 },
  { code: '002', namePt: 'Exeggutor de Alola', priceBrl: 0.10 },
  { code: '003', namePt: 'Volbeat', priceBrl: 0.15 },
  { code: '004', namePt: 'Illumise', priceBrl: 0.13 },
  { code: '005', namePt: 'Tropius', priceBrl: 0.05 },
  { code: '006', namePt: 'Cherubi', priceBrl: 0.10 },
  { code: '007', namePt: 'Cherrim', priceBrl: 0.15 },
  { code: '008', namePt: 'Vivillon', priceBrl: 0.09 },
  { code: '009', namePt: 'Vulpix', priceBrl: 0.09 },
  { code: '010', namePt: 'Ninetales', priceBrl: 0.20 },
  { code: '011', namePt: 'Moltres', priceBrl: 0.15 },
  { code: '012', namePt: 'Ho-Oh', priceBrl: 0.15 },
  { code: '013', namePt: 'Victini', priceBrl: 0.10 },
  { code: '014', namePt: 'Reshiram', priceBrl: 0.10 },
  { code: '015', namePt: 'Fuecoco ex', priceBrl: 1.00 },
  { code: '016', namePt: 'Slowpoke', priceBrl: 0.10 },
  { code: '017', namePt: 'Lapras', priceBrl: 0.20 },
  { code: '018', namePt: 'Articuno', priceBrl: 0.20 },
  { code: '019', namePt: 'Kyogre', priceBrl: 0.15 },
  { code: '020', namePt: 'Palkia', priceBrl: 0.15 },
  { code: '021', namePt: 'Greninja ex', priceBrl: 1.98 },
  { code: '022', namePt: 'Wishiwashi', priceBrl: 0.05 },
  // 30 Pikachus regulares (023 a 052) — R$ 0,50 a R$ 2,00
  { code: '023', namePt: 'Pikachu', priceBrl: 1.89 },
  { code: '024', namePt: 'Pikachu', priceBrl: 1.90 },
  { code: '025', namePt: 'Pikachu', priceBrl: 1.99 },
  { code: '026', namePt: 'Pikachu', priceBrl: 1.99 },
  { code: '027', namePt: 'Pikachu', priceBrl: 2.90 },
  { code: '028', namePt: 'Pikachu', priceBrl: 2.39 },
  { code: '029', namePt: 'Pikachu', priceBrl: 1.80 },
  { code: '030', namePt: 'Pikachu', priceBrl: 1.40 },
  { code: '031', namePt: 'Pikachu', priceBrl: 1.00 },
  { code: '032', namePt: 'Pikachu', priceBrl: 1.99 },
  { code: '033', namePt: 'Pikachu', priceBrl: 0.89 },
  { code: '034', namePt: 'Pikachu', priceBrl: 1.00 },
  { code: '035', namePt: 'Pikachu', priceBrl: 1.40 },
  { code: '036', namePt: 'Pikachu', priceBrl: 1.58 },
  { code: '037', namePt: 'Pikachu', priceBrl: 1.99 },
  { code: '038', namePt: 'Pikachu', priceBrl: 0.50 },
  { code: '039', namePt: 'Pikachu', priceBrl: 2.00 },
  { code: '040', namePt: 'Pikachu', priceBrl: 2.48 },
  { code: '041', namePt: 'Pikachu', priceBrl: 1.39 },
  { code: '042', namePt: 'Pikachu', priceBrl: 1.99 },
  { code: '043', namePt: 'Pikachu', priceBrl: 1.89 },
  { code: '044', namePt: 'Pikachu', priceBrl: 1.99 },
  { code: '045', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '046', namePt: 'Pikachu', priceBrl: 1.99 },
  { code: '047', namePt: 'Pikachu', priceBrl: 2.44 },
  { code: '048', namePt: 'Pikachu', priceBrl: 2.50 },
  { code: '049', namePt: 'Pikachu', priceBrl: 1.50 },
  { code: '050', namePt: 'Pikachu', priceBrl: 2.00 },
  { code: '051', namePt: 'Pikachu', priceBrl: 1.99 },
  { code: '052', namePt: 'Pikachu', priceBrl: 1.45 },
  // Raras Duplas / ex regulares e demais do base set
  { code: '053', namePt: 'Pikachu ex', priceBrl: 1.99 },
  { code: '054', namePt: 'Pikachu ex', priceBrl: 2.99 },
  { code: '055', namePt: 'Zapdos', priceBrl: 0.20 },
  { code: '056', namePt: 'Zekrom', priceBrl: 0.10 },
  { code: '057', namePt: 'Zeraora', priceBrl: 0.15 },
  { code: '058', namePt: 'Toxel', priceBrl: 0.10 },
  { code: '059', namePt: 'Toxtricity', priceBrl: 0.15 },
  { code: '060', namePt: 'Toxtricity', priceBrl: 0.15 },
  { code: '061', namePt: 'Morpeko', priceBrl: 0.10 },
  { code: '062', namePt: 'Miraidon', priceBrl: 0.15 },
  { code: '063', namePt: 'Mewtwo', priceBrl: 0.20 },
  { code: '064', namePt: 'Mewtwo ex', priceBrl: 0.90 },
  { code: '065', namePt: 'Mew', priceBrl: 0.15 },
  { code: '066', namePt: 'Mew ex', priceBrl: 4.49 },
  { code: '067', namePt: 'Marill', priceBrl: 0.10 },
  { code: '068', namePt: 'Azumarill', priceBrl: 0.15 },
  { code: '069', namePt: 'Espeon', priceBrl: 0.50 },
  { code: '070', namePt: 'Espeon ex', priceBrl: 1.00 },
  { code: '071', namePt: 'Sylveon ex', priceBrl: 2.00 },
  { code: '072', namePt: 'Unown', priceBrl: 0.10 },
  { code: '073', namePt: 'Drifloon', priceBrl: 0.10 },
  { code: '074', namePt: 'Cresselia', priceBrl: 0.15 },
  { code: '075', namePt: 'Chandelure', priceBrl: 0.15 },
  { code: '076', namePt: 'Xerneas', priceBrl: 0.10 },
  { code: '077', namePt: 'Comfey', priceBrl: 0.09 },
  { code: '078', namePt: 'Cosmog', priceBrl: 0.09 },
  { code: '079', namePt: 'Cosmoem', priceBrl: 0.20 },
  { code: '080', namePt: 'Lunala', priceBrl: 0.15 },
  { code: '081', namePt: 'Gimmighoul', priceBrl: 0.05 },
  { code: '082', namePt: 'Groudon', priceBrl: 0.10 },
  { code: '083', namePt: 'Lucario', priceBrl: 0.15 },
  { code: '084', namePt: 'Seismitoad', priceBrl: 0.09 },
  { code: '085', namePt: 'Lycanroc', priceBrl: 0.10 },
  { code: '086', namePt: 'Koraidon', priceBrl: 0.14 },
  { code: '087', namePt: 'Nidoran♀', priceBrl: 0.09 },
  { code: '088', namePt: 'Nidorina', priceBrl: 0.10 },
  { code: '089', namePt: 'Meowth de Alola', priceBrl: 0.10 },
  { code: '090', namePt: 'Gengar ex', priceBrl: 3.00 },
  { code: '091', namePt: 'Umbreon', priceBrl: 0.35 },
  { code: '092', namePt: 'Umbreon ex', priceBrl: 1.79 },
  { code: '093', namePt: 'Murkrow', priceBrl: 0.09 },
  { code: '094', namePt: 'Scraggy', priceBrl: 0.10 },
  { code: '095', namePt: 'Zorua', priceBrl: 0.10 },
  { code: '096', namePt: 'Zoroark', priceBrl: 0.10 },
  { code: '097', namePt: 'Deino', priceBrl: 0.05 },
  { code: '098', namePt: 'Zweilous', priceBrl: 0.14 },
  { code: '099', namePt: 'Hydreigon', priceBrl: 0.20 },
  { code: '100', namePt: 'Yveltal', priceBrl: 0.14 },
  { code: '101', namePt: 'Meowth de Galar', priceBrl: 0.15 },
  { code: '102', namePt: 'Jirachi ex', priceBrl: 0.90 },
  { code: '103', namePt: 'Dialga', priceBrl: 0.10 },
  { code: '104', namePt: 'Ferrothorn', priceBrl: 0.05 },
  { code: '105', namePt: 'Solgaleo', priceBrl: 0.15 },
  { code: '106', namePt: 'Zacian', priceBrl: 0.15 },
  { code: '107', namePt: 'Zamazenta', priceBrl: 0.10 },
  { code: '108', namePt: 'Gholdengo', priceBrl: 0.20 },
  { code: '109', namePt: 'Salamence ex', priceBrl: 0.50 },
  { code: '110', namePt: 'Jangmo-o', priceBrl: 0.03 },
  { code: '111', namePt: 'Hakamo-o', priceBrl: 0.09 },
  { code: '112', namePt: 'Kommo-o', priceBrl: 0.15 },
  { code: '113', namePt: 'Meowth', priceBrl: 0.10 },
  { code: '114', namePt: 'Kangaskhan', priceBrl: 0.10 },
  { code: '115', namePt: 'Ditto', priceBrl: 0.10 },
  { code: '116', namePt: 'Eevee', priceBrl: 0.05 },
  { code: '117', namePt: 'Eevee', priceBrl: 0.30 },
  { code: '118', namePt: 'Eevee', priceBrl: 0.30 },
  { code: '119', namePt: 'Snorlax', priceBrl: 0.19 },
  { code: '120', namePt: 'Igglybuff', priceBrl: 0.20 },
  { code: '121', namePt: 'Lugia', priceBrl: 0.10 },
  { code: '122', namePt: 'Zorua de Hisui', priceBrl: 0.10 },
  { code: '123', namePt: 'Zoroark de Hisui', priceBrl: 0.15 },
  { code: '124', namePt: 'Minior', priceBrl: 0.10 },
  { code: '125', namePt: 'Maushold', priceBrl: 0.20 },
  { code: '126', namePt: 'Poké Tablet', priceBrl: 0.49 },
  { code: '127', namePt: 'Substituição', priceBrl: 0.20 },
  { code: '128', namePt: 'Ultra Bola', priceBrl: 0.45 },

  // =========================================================================
  // 2. ILUSTRAÇÕES RARAS (129 a 146)
  // =========================================================================
  { code: '129', namePt: 'Exeggutor de Alola', priceBrl: 5.00 },
  { code: '130', namePt: 'Moltres', priceBrl: 9.50 },
  { code: '131', namePt: 'Lapras', priceBrl: 14.90 },
  { code: '132', namePt: 'Articuno', priceBrl: 12.00 },
  { code: '133', namePt: 'Zapdos', priceBrl: 10.00 },
  { code: '134', namePt: 'Toxtricity', priceBrl: 4.50 },
  { code: '135', namePt: 'Morpeko', priceBrl: 9.00 },
  { code: '136', namePt: 'Drifloon', priceBrl: 4.00 },
  { code: '137', namePt: 'Chandelure', priceBrl: 5.00 },
  { code: '138', namePt: 'Lycanroc', priceBrl: 4.99 },
  { code: '139', namePt: 'Meowth de Alola', priceBrl: 13.00 },
  { code: '140', namePt: 'Scraggy', priceBrl: 3.90 },
  { code: '141', namePt: 'Meowth de Galar', priceBrl: 13.99 },
  { code: '142', namePt: 'Gholdengo', priceBrl: 3.00 },
  { code: '143', namePt: 'Kommo-o', priceBrl: 4.00 },
  { code: '144', namePt: 'Meowth', priceBrl: 19.00 },
  { code: '145', namePt: 'Zorua de Hisui', priceBrl: 9.50 },
  { code: '146', namePt: 'Maushold', priceBrl: 12.00 },

  // =========================================================================
  // 3. ILUSTRAÇÕES RARAS ESPECIAIS E RARAS FUTURISTAS (147 a 158)
  // =========================================================================
  { code: '147', namePt: 'Fuecoco ex', priceBrl: 34.99 },
  { code: '148', namePt: 'Greninja ex', priceBrl: 62.00 },
  { code: '149', namePt: 'Pikachu ex', priceBrl: 165.00 },
  { code: '150', namePt: 'Pikachu ex', priceBrl: 180.00 },
  { code: '151', namePt: 'Mewtwo ex', priceBrl: 169.00 },
  { code: '152', namePt: 'Mew ex', priceBrl: 285.00 },
  { code: '153', namePt: 'Sylveon ex', priceBrl: 140.00 },
  { code: '154', namePt: 'Gengar ex', priceBrl: 210.00 },
  { code: '155', namePt: 'Jirachi ex', priceBrl: 100.00 },
  { code: '156', namePt: 'Salamence ex', priceBrl: 46.00 },
  { code: '157', namePt: 'Mewtwo ex', priceBrl: 110.00 },
  { code: '158', namePt: 'Mew ex', priceBrl: 132.00 },

  // =========================================================================
  // 4. COLEÇÃO CLÁSSICA (30 cartas — 30C-C)
  // =========================================================================
  { code: 'C 58', namePt: 'Pikachu (058/30)', priceBrl: 90.00 },
  { code: 'C 4', namePt: 'Charizard (004/30)', priceBrl: 666.40 },
  { code: 'C 18', namePt: 'Misty (018/30)', priceBrl: 36.79 },
  { code: 'C 69', namePt: 'Jigglypuff da Érica (069/30)', priceBrl: 33.00 },
  { code: 'C 25', namePt: 'Sneasel (025/30)', priceBrl: 12.00 },
  { code: 'C 106', namePt: 'Celebi Luminescente (106c/30)', priceBrl: 60.00 },
  { code: 'C 149', namePt: 'Lugia (149/30)', priceBrl: 390.00 },
  { code: 'C 5', namePt: 'Delcatty (005/30)', priceBrl: 14.50 },
  { code: 'C 19', namePt: 'Tyranitar Sombrio (019/30)', priceBrl: 25.00 },
  { code: 'C 108', namePt: 'Scizor ex (108/30)', priceBrl: 26.00 },
  { code: 'C 11', namePt: 'Metagross δ (011/30)', priceBrl: 20.00 },
  { code: 'C 106B', namePt: 'Palkia LV.X (106/30)', priceBrl: 39.99 },
  { code: 'C 43', namePt: 'Uxie (043/30)', priceBrl: 14.99 },
  { code: 'C 47', namePt: 'Crobat G (047/30)', priceBrl: 15.00 },
  { code: 'C 94', namePt: 'Gengar (094/30)', priceBrl: 170.00 },
  { code: 'C 99', namePt: 'Darkrai & Cresselia LENDA (099/30)', priceBrl: 45.00 },
  { code: 'C 100', namePt: 'Darkrai & Cresselia LENDA (100/30)', priceBrl: 45.00 },
  { code: 'C 101', namePt: 'N (101/30)', priceBrl: 70.00 },
  { code: 'C 85', namePt: 'Rayquaza-EX (085/30)', priceBrl: 61.99 },
  { code: 'C 11B', namePt: 'Genesect-EX (011b/30)', priceBrl: 28.00 },
  { code: 'C 106C', namePt: 'M Gardevoir-EX (106b/30)', priceBrl: 52.00 },
  { code: 'C 41', namePt: 'Greninja TURBO (041/30)', priceBrl: 38.00 },
  { code: 'C 89', namePt: 'Solgaleo-GX (089/30)', priceBrl: 22.00 },
  { code: 'C 57', namePt: 'Buzzwole-GX (057/30)', priceBrl: 14.90 },
  { code: 'C 33', namePt: 'Pikachu e Zekrom-GX (033/30)', priceBrl: 90.00 },
  { code: 'C 138', namePt: 'Zacian V (138/30)', priceBrl: 25.00 },
  { code: 'C 50', namePt: 'Raikou (050/30)', priceBrl: 44.00 },
  { code: 'C 114', namePt: 'Mew-VMAX (114/30)', priceBrl: 90.00 },
  { code: 'C 123', namePt: 'Arceus V-ASTRO (123/30)', priceBrl: 40.00 },
  { code: 'C 203', namePt: 'Magikarp (203/30)', priceBrl: 295.00 },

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

  // 6. Promocionais de 30 anos (ao final para preservar os IDs existentes).
  // Ditto MEP 106: Zukan/MYPCards, PT, atualizado em 23/12/2026.
  { code: 'MEP 106', namePt: 'Ditto', priceBrl: 29.90 },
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

// =========================================================================
// ME02.5 — Megaevolução — Heróis Excelsos (295 cartas)
// =========================================================================
const OFFICIAL_ASCENDED_HEROES_ENTRIES: OfficialEntry[] = [
  // Base / Treinadores / Energias (001 a 217)
  { code: '001', namePt: 'Oddish da Érica', priceBrl: 0.45 },
  { code: '002', namePt: 'Gloom da Érica', priceBrl: 0.65 },
  { code: '003', namePt: 'Vileplume ex da Érica', priceBrl: 4.50 },
  { code: '004', namePt: 'Bellsprout da Érica', priceBrl: 0.45 },
  { code: '005', namePt: 'Weepinbell da Érica', priceBrl: 0.65 },
  { code: '006', namePt: 'Victreebel da Érica', priceBrl: 1.20 },
  { code: '007', namePt: 'Tangela da Érica', priceBrl: 0.70 },
  { code: '008', namePt: 'Chikorita', priceBrl: 0.45 },
  { code: '009', namePt: 'Bayleef', priceBrl: 0.65 },
  { code: '010', namePt: 'Mega Meganium ex', priceBrl: 8.50 },
  { code: '011', namePt: 'Wurmple', priceBrl: 0.40 },
  { code: '012', namePt: 'Silcoon', priceBrl: 0.45 },
  { code: '013', namePt: 'Beautifly', priceBrl: 0.85 },
  { code: '014', namePt: 'Cascoon', priceBrl: 0.45 },
  { code: '015', namePt: 'Dustox', priceBrl: 0.85 },
  { code: '016', namePt: 'Budew', priceBrl: 0.45 },
  { code: '017', namePt: 'Grubbin', priceBrl: 0.45 },
  { code: '018', namePt: 'Tarountula da Equipe Rocket', priceBrl: 0.45 },
  { code: '019', namePt: 'Spidops da Equipe Rocket', priceBrl: 0.85 },
  { code: '020', namePt: 'Charmander', priceBrl: 0.70 },
  { code: '021', namePt: 'Charmeleon', priceBrl: 1.00 },
  { code: '022', namePt: 'Mega Charizard Y ex', priceBrl: 16.00 },
  { code: '023', namePt: 'Slugma do Ethan', priceBrl: 0.45 },
  { code: '024', namePt: 'Magcargo do Ethan', priceBrl: 0.85 },
  { code: '025', namePt: 'Entei', priceBrl: 1.80 },
  { code: '026', namePt: 'Ho-Oh ex do Ethan', priceBrl: 6.50 },
  { code: '027', namePt: 'Numel', priceBrl: 0.45 },
  { code: '028', namePt: 'Camerupt', priceBrl: 0.85 },
  { code: '029', namePt: 'Tepig', priceBrl: 0.45 },
  { code: '030', namePt: 'Pignite', priceBrl: 0.65 },
  { code: '031', namePt: 'Mega Emboar ex', priceBrl: 9.00 },
  { code: '032', namePt: 'Darumaka do N', priceBrl: 0.45 },
  { code: '033', namePt: 'Darmanitan do N', priceBrl: 0.90 },
  { code: '034', namePt: 'Salandit', priceBrl: 0.45 },
  { code: '035', namePt: 'Salazzle', priceBrl: 0.85 },
  { code: '036', namePt: 'Scorbunny', priceBrl: 0.45 },
  { code: '037', namePt: 'Raboot', priceBrl: 0.65 },
  { code: '038', namePt: 'Cinderace ex', priceBrl: 4.50 },
  { code: '039', namePt: 'Psyduck', priceBrl: 0.60 },
  { code: '040', namePt: 'Golduck', priceBrl: 0.85 },
  { code: '041', namePt: 'Totodile', priceBrl: 0.50 },
  { code: '042', namePt: 'Croconaw', priceBrl: 0.70 },
  { code: '043', namePt: 'Mega Feraligatr ex', priceBrl: 9.50 },
  { code: '044', namePt: 'Sneasel', priceBrl: 0.45 },
  { code: '045', namePt: 'Weavile', priceBrl: 0.90 },
  { code: '046', namePt: 'Snorunt', priceBrl: 0.45 },
  { code: '047', namePt: 'Mega Froslass ex', priceBrl: 8.50 },
  { code: '048', namePt: 'Regice ex', priceBrl: 4.50 },
  { code: '049', namePt: 'Vanillite do N', priceBrl: 0.45 },
  { code: '050', namePt: 'Vanillish do N', priceBrl: 0.65 },
  { code: '051', namePt: 'Vanilluxe do N', priceBrl: 1.10 },
  { code: '052', namePt: 'Snom', priceBrl: 0.45 },
  { code: '053', namePt: 'Frosmoth', priceBrl: 0.90 },
  { code: '054', namePt: 'Glastrier', priceBrl: 1.40 },
  { code: '055', namePt: 'Pikachu', priceBrl: 1.20 },
  { code: '056', namePt: 'Raichu', priceBrl: 1.10 },
  { code: '057', namePt: 'Pikachu ex', priceBrl: 12.00 },
  { code: '058', namePt: 'Voltorb ex', priceBrl: 4.20 },
  { code: '059', namePt: 'Tynamo', priceBrl: 0.45 },
  { code: '060', namePt: 'Eelektrik', priceBrl: 0.65 },
  { code: '061', namePt: 'Mega Eelektross ex', priceBrl: 8.00 },
  { code: '062', namePt: 'Stunfisk', priceBrl: 0.65 },
  { code: '063', namePt: 'Helioptile', priceBrl: 0.45 },
  { code: '064', namePt: 'Heliolisk', priceBrl: 0.85 },
  { code: '065', namePt: 'Charjabug', priceBrl: 0.50 },
  { code: '066', namePt: 'Vikavolt', priceBrl: 0.90 },
  { code: '067', namePt: 'Tapu Koko', priceBrl: 1.40 },
  { code: '068', namePt: 'Pincurchin ex do Lupo', priceBrl: 4.50 },
  { code: '069', namePt: 'Tadbulb da Kissera', priceBrl: 0.45 },
  { code: '070', namePt: 'Bellibolt ex da Kissera', priceBrl: 5.50 },
  { code: '071', namePt: 'Wattrel da Kissera', priceBrl: 0.45 },
  { code: '072', namePt: 'Kilowattrel da Kissera', priceBrl: 0.90 },
  { code: '073', namePt: 'Miraidon ex', priceBrl: 5.50 },
  { code: '074', namePt: 'Clefairy', priceBrl: 0.70 },
  { code: '075', namePt: 'Clefable', priceBrl: 1.10 },
  { code: '076', namePt: 'Clefairy ex da Lílian', priceBrl: 6.50 },
  { code: '077', namePt: 'Exeggcute da Equipe Rocket', priceBrl: 0.50 },
  { code: '078', namePt: 'Exeggutor da Equipe Rocket', priceBrl: 1.00 },
  { code: '079', namePt: 'Mewtwo ex da Equipe Rocket', priceBrl: 13.00 },
  { code: '080', namePt: 'Togepi', priceBrl: 0.50 },
  { code: '081', namePt: 'Togetic', priceBrl: 0.70 },
  { code: '082', namePt: 'Togekiss', priceBrl: 1.20 },
  { code: '083', namePt: 'Marill', priceBrl: 0.50 },
  { code: '084', namePt: 'Azumarill ex', priceBrl: 4.80 },
  { code: '085', namePt: 'Misdreavus', priceBrl: 0.50 },
  { code: '086', namePt: 'Mismagius', priceBrl: 0.90 },
  { code: '087', namePt: 'Ralts', priceBrl: 0.55 },
  { code: '088', namePt: 'Kirlia', priceBrl: 0.75 },
  { code: '089', namePt: 'Mega Gardevoir ex', priceBrl: 14.00 },
  { code: '090', namePt: 'Shuppet', priceBrl: 0.45 },
  { code: '091', namePt: 'Banette', priceBrl: 0.85 },
  { code: '092', namePt: 'Rotom', priceBrl: 0.80 },
  { code: '093', namePt: 'Swirlix', priceBrl: 0.45 },
  { code: '094', namePt: 'Slurpuff', priceBrl: 0.85 },
  { code: '095', namePt: 'Phantump do Lupo', priceBrl: 0.45 },
  { code: '096', namePt: 'Trevenant do Lupo', priceBrl: 0.90 },
  { code: '097', namePt: 'Mimikyu da Equipe Rocket', priceBrl: 1.20 },
  { code: '098', namePt: 'Spectrier', priceBrl: 1.40 },
  { code: '099', namePt: 'Munkidori', priceBrl: 1.10 },
  { code: '100', namePt: 'Diglett da Equipe Rocket', priceBrl: 0.45 },
  { code: '101', namePt: 'Dugtrio da Equipe Rocket', priceBrl: 0.85 },
  { code: '102', namePt: 'Hitmontop', priceBrl: 0.80 },
  { code: '103', namePt: 'Meditite', priceBrl: 0.45 },
  { code: '104', namePt: 'Medicham', priceBrl: 0.85 },
  { code: '105', namePt: 'Lunatone', priceBrl: 0.75 },
  { code: '106', namePt: 'Solrock', priceBrl: 0.75 },
  { code: '107', namePt: 'Regirock ex', priceBrl: 4.50 },
  { code: '108', namePt: 'Groudon', priceBrl: 1.80 },
  { code: '109', namePt: 'Gible da Cíntia', priceBrl: 0.60 },
  { code: '110', namePt: 'Gabite da Cíntia', priceBrl: 0.85 },
  { code: '111', namePt: 'Garchomp ex da Cíntia', priceBrl: 7.50 },
  { code: '112', namePt: 'Riolu', priceBrl: 0.60 },
  { code: '113', namePt: 'Mega Lucario ex', priceBrl: 13.00 },
  { code: '114', namePt: 'Stunfisk ex', priceBrl: 4.20 },
  { code: '115', namePt: 'Pancham', priceBrl: 0.45 },
  { code: '116', namePt: 'Mega Hawlucha ex', priceBrl: 8.50 },
  { code: '117', namePt: 'Carbink', priceBrl: 0.70 },
  { code: '118', namePt: 'Rolycoly', priceBrl: 0.45 },
  { code: '119', namePt: 'Carkol', priceBrl: 0.65 },
  { code: '120', namePt: 'Coalossal', priceBrl: 1.10 },
  { code: '121', namePt: 'Koraidon ex', priceBrl: 5.50 },
  { code: '122', namePt: 'Okidogi', priceBrl: 1.10 },
  { code: '123', namePt: 'Gastly', priceBrl: 0.65 },
  { code: '124', namePt: 'Haunter', priceBrl: 0.90 },
  { code: '125', namePt: 'Mega Gengar ex', priceBrl: 15.00 },
  { code: '126', namePt: 'Murkrow da Equipe Rocket', priceBrl: 0.45 },
  { code: '127', namePt: 'Honchkrow da Equipe Rocket', priceBrl: 0.90 },
  { code: '128', namePt: 'Poochyena', priceBrl: 0.45 },
  { code: '129', namePt: 'Mightyena', priceBrl: 0.85 },
  { code: '130', namePt: 'Zigzagoon de Galar', priceBrl: 0.45 },
  { code: '131', namePt: 'Linoone de Galar', priceBrl: 0.75 },
  { code: '132', namePt: 'Obstagoon de Galar', priceBrl: 1.10 },
  { code: '133', namePt: 'Spiritomb da Cíntia', priceBrl: 0.90 },
  { code: '134', namePt: 'Scraggy', priceBrl: 0.45 },
  { code: '135', namePt: 'Mega Scrafty ex', priceBrl: 8.00 },
  { code: '136', namePt: 'Zorua do N', priceBrl: 0.60 },
  { code: '137', namePt: 'Zoroark ex do N', priceBrl: 6.50 },
  { code: '138', namePt: 'Vullaby', priceBrl: 0.45 },
  { code: '139', namePt: 'Mandibuzz ex', priceBrl: 4.50 },
  { code: '140', namePt: 'Pangoro', priceBrl: 0.90 },
  { code: '141', namePt: 'Hoopa', priceBrl: 1.30 },
  { code: '142', namePt: 'Fezandipiti ex', priceBrl: 6.00 },
  { code: '143', namePt: 'Pecharunt', priceBrl: 1.30 },
  { code: '144', namePt: 'Mawile', priceBrl: 0.70 },
  { code: '145', namePt: 'Registeel ex', priceBrl: 4.50 },
  { code: '146', namePt: 'Pawniard', priceBrl: 0.45 },
  { code: '147', namePt: 'Bisharp', priceBrl: 0.80 },
  { code: '148', namePt: 'Kingambit', priceBrl: 1.30 },
  { code: '149', namePt: 'Togedemaru ex', priceBrl: 4.20 },
  { code: '150', namePt: 'Dratini', priceBrl: 0.70 },
  { code: '151', namePt: 'Dragonair', priceBrl: 1.00 },
  { code: '152', namePt: 'Mega Dragonite ex', priceBrl: 15.00 },
  { code: '153', namePt: 'Rayquaza', priceBrl: 2.00 },
  { code: '154', namePt: 'Reshiram do N', priceBrl: 1.80 },
  { code: '155', namePt: 'Zekrom do N', priceBrl: 1.80 },
  { code: '156', namePt: 'Noibat', priceBrl: 0.45 },
  { code: '157', namePt: 'Noivern', priceBrl: 0.90 },
  { code: '158', namePt: 'Dreepy', priceBrl: 0.50 },
  { code: '159', namePt: 'Drakloak', priceBrl: 0.75 },
  { code: '160', namePt: 'Dragapult ex', priceBrl: 7.50 },
  { code: '161', namePt: 'Meowth da Equipe Rocket', priceBrl: 0.65 },
  { code: '162', namePt: 'Kangaskhan ex da Equipe Rocket', priceBrl: 5.50 },
  { code: '163', namePt: 'Dunsparce do Lauro', priceBrl: 0.50 },
  { code: '164', namePt: 'Dudunsparce ex do Lauro', priceBrl: 4.80 },
  { code: '165', namePt: 'Skitty', priceBrl: 0.45 },
  { code: '166', namePt: 'Delcatty', priceBrl: 0.85 },
  { code: '167', namePt: 'Zangoose ex', priceBrl: 4.20 },
  { code: '168', namePt: 'Starly do Lauro', priceBrl: 0.45 },
  { code: '169', namePt: 'Staravia do Lauro', priceBrl: 0.65 },
  { code: '170', namePt: 'Staraptor do Lauro', priceBrl: 1.00 },
  { code: '171', namePt: 'Rotom Ventilador', priceBrl: 0.80 },
  { code: '172', namePt: 'Mega Audino ex', priceBrl: 7.50 },
  { code: '173', namePt: 'Rufflet do Lauro', priceBrl: 0.45 },
  { code: '174', namePt: 'Braviary do Lauro', priceBrl: 0.90 },
  { code: '175', namePt: 'Komala do Lauro', priceBrl: 0.65 },
  { code: '176', namePt: 'Drampa', priceBrl: 0.85 },
  { code: '177', namePt: 'Cramorant do Lupo', priceBrl: 0.75 },
  { code: '178', namePt: 'Terapagos', priceBrl: 1.30 },
  { code: '179', namePt: 'Terapagos ex', priceBrl: 6.50 },
  { code: '180', namePt: 'Traquinagem da Acerola', priceBrl: 1.00 },
  { code: '181', namePt: 'Balão de Ar', priceBrl: 0.90 },
  { code: '182', namePt: 'Amor e Paz', priceBrl: 0.90 },
  { code: '183', namePt: 'Ordem da Chefia (Corbeau)', priceBrl: 1.00 },
  { code: '184', namePt: 'Poffin de Colega', priceBrl: 0.80 },
  { code: '185', namePt: 'Canari', priceBrl: 1.00 },
  { code: '186', namePt: 'Contra-ataque de Alcance', priceBrl: 0.90 },
  { code: '187', namePt: 'Gongo de Luta', priceBrl: 0.90 },
  { code: '188', namePt: 'Floresta da Vitalidade', priceBrl: 0.90 },
  { code: '189', namePt: 'Trompete de Vidro', priceBrl: 0.90 },
  { code: '190', namePt: 'Espírito de Luta da Iris', priceBrl: 1.00 },
  { code: '191', namePt: 'Esfera de Luz', priceBrl: 0.90 },
  { code: '192', namePt: 'Determinação da Lílian', priceBrl: 1.10 },
  { code: '193', namePt: 'Megassinal', priceBrl: 0.90 },
  { code: '194', namePt: 'Jardim Misterioso', priceBrl: 0.90 },
  { code: '195', namePt: 'PP Up do N', priceBrl: 0.90 },
  { code: '196', namePt: 'Maca Noturna', priceBrl: 0.90 },
  { code: '197', namePt: 'Mina Noturna', priceBrl: 0.90 },
  { code: '198', namePt: 'Poké Tablet', priceBrl: 0.70 },
  { code: '199', namePt: 'Suplemento Premium Pro', priceBrl: 1.20 },
  { code: '200', namePt: 'Surfista', priceBrl: 0.90 },
  { code: '201', namePt: 'Apollo da Equipe Rocket', priceBrl: 1.10 },
  { code: '202', namePt: 'Athena da Equipe Rocket', priceBrl: 1.10 },
  { code: '203', namePt: 'Fábrica da Equipe Rocket', priceBrl: 0.90 },
  { code: '204', namePt: 'Giovanni da Equipe Rocket', priceBrl: 1.20 },
  { code: '205', namePt: 'Grande Bola da Equipe Rocket', priceBrl: 0.80 },
  { code: '206', namePt: 'Hipnotizador da Equipe Rocket', priceBrl: 0.90 },
  { code: '207', namePt: 'Petrel da Equipe Rocket', priceBrl: 1.00 },
  { code: '208', namePt: 'Próton da Equipe Rocket', priceBrl: 1.00 },
  { code: '209', namePt: 'Transmissor da Equipe Rocket', priceBrl: 0.90 },
  { code: '210', namePt: 'Torre de Vigia da Equipe Rocket', priceBrl: 0.90 },
  { code: '211', namePt: 'Escama Espessa', priceBrl: 0.80 },
  { code: '212', namePt: 'Sucateador de Ferramentas', priceBrl: 0.90 },
  { code: '213', namePt: 'Ultra Bola', priceBrl: 0.90 },
  { code: '214', namePt: 'Urbano', priceBrl: 0.90 },
  { code: '215', namePt: 'Garçonete', priceBrl: 0.90 },
  { code: '216', namePt: 'Energia de Prisma', priceBrl: 1.20 },
  { code: '217', namePt: 'Energia da Equipe Rocket', priceBrl: 1.20 },

  // Ilustrações Raras (218 a 250) e Raras Ultra (251 a 274)
  { code: '218', namePt: 'Tangela da Érica (IR)', priceBrl: 16.00 },
  { code: '219', namePt: 'Beautifly (IR)', priceBrl: 16.00 },
  { code: '220', namePt: 'Dustox (IR)', priceBrl: 15.00 },
  { code: '221', namePt: 'Budew (IR)', priceBrl: 15.00 },
  { code: '222', namePt: 'Magcargo do Ethan (IR)', priceBrl: 16.00 },
  { code: '223', namePt: 'Numel (IR)', priceBrl: 14.00 },
  { code: '224', namePt: 'Salazzle (IR)', priceBrl: 15.00 },
  { code: '225', namePt: 'Scorbunny (IR)', priceBrl: 18.00 },
  { code: '226', namePt: 'Psyduck (IR)', priceBrl: 22.00 },
  { code: '227', namePt: 'Snorunt (IR)', priceBrl: 15.00 },
  { code: '228', namePt: 'Weavile (IR)', priceBrl: 16.00 },
  { code: '229', namePt: 'Heliolisk (IR)', priceBrl: 14.00 },
  { code: '230', namePt: 'Vikavolt (IR)', priceBrl: 16.00 },
  { code: '231', namePt: 'Wattrel da Kissera (IR)', priceBrl: 15.00 },
  { code: '232', namePt: 'Marill (IR)', priceBrl: 17.00 },
  { code: '233', namePt: 'Misdreavus (IR)', priceBrl: 16.00 },
  { code: '234', namePt: 'Banette (IR)', priceBrl: 15.00 },
  { code: '235', namePt: 'Togekiss (IR)', priceBrl: 18.00 },
  { code: '236', namePt: 'Slurpuff (IR)', priceBrl: 15.00 },
  { code: '237', namePt: 'Trevenant do Lupo (IR)', priceBrl: 16.00 },
  { code: '238', namePt: 'Mimikyu da Equipe Rocket (IR)', priceBrl: 26.00 },
  { code: '239', namePt: 'Dugtrio da Equipe Rocket (IR)', priceBrl: 16.00 },
  { code: '240', namePt: 'Hitmontop (IR)', priceBrl: 14.00 },
  { code: '241', namePt: 'Medicham (IR)', priceBrl: 14.00 },
  { code: '242', namePt: 'Carbink (IR)', priceBrl: 14.00 },
  { code: '243', namePt: 'Mightyena (IR)', priceBrl: 15.00 },
  { code: '244', namePt: 'Spiritomb da Cíntia (IR)', priceBrl: 17.00 },
  { code: '245', namePt: 'Obstagoon de Galar (IR)', priceBrl: 16.00 },
  { code: '246', namePt: 'Mawile (IR)', priceBrl: 16.00 },
  { code: '247', namePt: 'Dreepy (IR)', priceBrl: 18.00 },
  { code: '248', namePt: 'Drakloak (IR)', priceBrl: 18.00 },
  { code: '249', namePt: 'Staraptor do Lauro (IR)', priceBrl: 16.00 },
  { code: '250', namePt: 'Rotom Ventilador (IR)', priceBrl: 16.00 },
  { code: '251', namePt: 'Sprigatito ex (UR)', priceBrl: 20.00 },
  { code: '252', namePt: 'Stunfisk ex (UR)', priceBrl: 18.00 },
  { code: '253', namePt: 'Mega Audino ex (UR)', priceBrl: 20.00 },
  { code: '254', namePt: 'Amor e Paz (UR)', priceBrl: 16.00 },
  { code: '255', namePt: 'Treino de Faixa Preta (UR)', priceBrl: 18.00 },
  { code: '256', namePt: 'Ordem da Chefia (Corbeau) (UR)', priceBrl: 20.00 },
  { code: '257', namePt: 'Canari (UR)', priceBrl: 20.00 },
  { code: '258', namePt: 'Cheren (UR)', priceBrl: 20.00 },
  { code: '259', namePt: 'Contra-ataque de Alcance (UR)', priceBrl: 16.00 },
  { code: '260', namePt: 'Trompete de Vidro (UR)', priceBrl: 16.00 },
  { code: '261', namePt: 'Torre de Interferência (UR)', priceBrl: 16.00 },
  { code: '262', namePt: 'PP Up do N (UR)', priceBrl: 16.00 },
  { code: '263', namePt: 'Transmissor da Equipe Rocket (UR)', priceBrl: 16.00 },
  { code: '264', namePt: 'Ultra Bola (UR)', priceBrl: 22.00 },
  { code: '265', namePt: 'Mega Froslass ex (UR)', priceBrl: 24.00 },
  { code: '266', namePt: 'Mega Eelektross ex (UR)', priceBrl: 22.00 },
  { code: '267', namePt: 'Mega Diancie ex (UR)', priceBrl: 26.00 },
  { code: '268', namePt: 'Mega Hawlucha ex (UR)', priceBrl: 22.00 },
  { code: '269', namePt: 'Mega Gengar ex (UR)', priceBrl: 34.00 },
  { code: '270', namePt: 'Mega Scrafty ex (UR)', priceBrl: 22.00 },
  { code: '271', namePt: 'Mega Dragonite ex (UR)', priceBrl: 34.00 },
  { code: '272', namePt: 'Mega Meganium ex (UR)', priceBrl: 24.00 },
  { code: '273', namePt: 'Mega Emboar ex (UR)', priceBrl: 25.00 },
  { code: '274', namePt: 'Mega Feraligatr ex (UR)', priceBrl: 26.00 },

  // Ilustrações Raras Especiais / Mega Ataque (275 a 293) e Mega Rara Hiper (294 a 295)
  { code: '275', namePt: 'Mega Froslass ex (SIR)', priceBrl: 160.00 },
  { code: '276', namePt: 'Pikachu ex (SIR)', priceBrl: 240.00 },
  { code: '277', namePt: 'Pikachu ex (SIR)', priceBrl: 260.00 },
  { code: '278', namePt: 'Mega Eelektross ex (SIR)', priceBrl: 150.00 },
  { code: '279', namePt: 'Bellibolt ex da Kissera (SIR)', priceBrl: 145.00 },
  { code: '280', namePt: 'Clefairy ex da Lílian (SIR)', priceBrl: 190.00 },
  { code: '281', namePt: 'Mewtwo ex da Equipe Rocket (SIR)', priceBrl: 320.00 },
  { code: '282', namePt: 'Mega Diancie ex (SIR)', priceBrl: 180.00 },
  { code: '283', namePt: 'Mega Hawlucha ex (SIR)', priceBrl: 165.00 },
  { code: '284', namePt: 'Mega Gengar ex (SIR)', priceBrl: 340.00 },
  { code: '285', namePt: 'Mega Scrafty ex (SIR)', priceBrl: 155.00 },
  { code: '286', namePt: 'Zoroark ex do N (SIR)', priceBrl: 175.00 },
  { code: '287', namePt: 'Grimmsnarl ex da Marine (SIR)', priceBrl: 160.00 },
  { code: '288', namePt: 'Fezandipiti ex (SIR)', priceBrl: 140.00 },
  { code: '289', namePt: 'Metagross ex do Steven (SIR)', priceBrl: 195.00 },
  { code: '290', namePt: 'Mega Dragonite ex (SIR)', priceBrl: 330.00 },
  { code: '291', namePt: 'Canari (SIR)', priceBrl: 135.00 },
  { code: '292', namePt: 'Espírito de Luta da Iris (SIR)', priceBrl: 130.00 },
  { code: '293', namePt: 'Surfista (SIR)', priceBrl: 125.00 },
  { code: '294', namePt: 'Mega Charizard Y ex (HR)', priceBrl: 450.00 },
  { code: '295', namePt: 'Mega Dragonite ex (HR)', priceBrl: 420.00 },
];

// =========================================================================
// ME02 — Megaevolução — Fogo Fantasmagórico (130 cartas)
// =========================================================================
const OFFICIAL_PHANTASMAL_FLAMES_ENTRIES: OfficialEntry[] = [
  // Base / Treinadores / Energia (001 a 094)
  { code: '001', namePt: 'Oddish', priceBrl: 0.45 },
  { code: '002', namePt: 'Gloom', priceBrl: 0.65 },
  { code: '003', namePt: 'Vileplume', priceBrl: 1.00 },
  { code: '004', namePt: 'Mega Heracross ex', priceBrl: 9.00 },
  { code: '005', namePt: 'Lotad', priceBrl: 0.45 },
  { code: '006', namePt: 'Lombre', priceBrl: 0.65 },
  { code: '007', namePt: 'Ludicolo', priceBrl: 1.00 },
  { code: '008', namePt: 'Genesect', priceBrl: 1.40 },
  { code: '009', namePt: 'Nymble', priceBrl: 0.45 },
  { code: '010', namePt: 'Lokix', priceBrl: 0.85 },
  { code: '011', namePt: 'Charmander', priceBrl: 0.80 },
  { code: '012', namePt: 'Charmeleon', priceBrl: 1.10 },
  { code: '013', namePt: 'Mega Charizard X ex', priceBrl: 18.00 },
  { code: '014', namePt: 'Moltres', priceBrl: 1.80 },
  { code: '015', namePt: 'Darumaka', priceBrl: 0.45 },
  { code: '016', namePt: 'Darmanitan', priceBrl: 0.90 },
  { code: '017', namePt: 'Reshiram', priceBrl: 1.80 },
  { code: '018', namePt: 'Oricorio ex', priceBrl: 4.50 },
  { code: '019', namePt: 'Charcadet', priceBrl: 0.55 },
  { code: '020', namePt: 'Ceruledge', priceBrl: 1.40 },
  { code: '021', namePt: 'Seel', priceBrl: 0.45 },
  { code: '022', namePt: 'Dewgong', priceBrl: 0.85 },
  { code: '023', namePt: 'Swinub', priceBrl: 0.45 },
  { code: '024', namePt: 'Piloswine', priceBrl: 0.65 },
  { code: '025', namePt: 'Mamoswine', priceBrl: 1.10 },
  { code: '026', namePt: 'Suicune', priceBrl: 1.80 },
  { code: '027', namePt: 'Piplup', priceBrl: 0.55 },
  { code: '028', namePt: 'Prinplup', priceBrl: 0.75 },
  { code: '029', namePt: 'Rotom ex', priceBrl: 5.00 },
  { code: '030', namePt: 'Yamper', priceBrl: 0.50 },
  { code: '031', namePt: 'Boltund', priceBrl: 0.90 },
  { code: '032', namePt: 'Pawmi', priceBrl: 0.45 },
  { code: '033', namePt: 'Pawmo', priceBrl: 0.65 },
  { code: '034', namePt: 'Pawmot', priceBrl: 1.00 },
  { code: '035', namePt: 'Misdreavus', priceBrl: 0.50 },
  { code: '036', namePt: 'Mismagius ex', priceBrl: 5.00 },
  { code: '037', namePt: 'Snubbull', priceBrl: 0.45 },
  { code: '038', namePt: 'Granbull', priceBrl: 0.85 },
  { code: '039', namePt: 'Cresselia', priceBrl: 1.30 },
  { code: '040', namePt: 'Meloetta', priceBrl: 1.30 },
  { code: '041', namePt: 'Mega Diancie ex', priceBrl: 9.50 },
  { code: '042', namePt: 'Mimikyu', priceBrl: 1.20 },
  { code: '043', namePt: 'Milcery', priceBrl: 0.45 },
  { code: '044', namePt: 'Alcremie', priceBrl: 0.90 },
  { code: '045', namePt: 'Zacian', priceBrl: 1.50 },
  { code: '046', namePt: 'Bramblin', priceBrl: 0.45 },
  { code: '047', namePt: 'Brambleghast', priceBrl: 0.85 },
  { code: '048', namePt: 'Tauros de Paldea', priceBrl: 0.85 },
  { code: '049', namePt: 'Gligar', priceBrl: 0.45 },
  { code: '050', namePt: 'Gliscor', priceBrl: 0.90 },
  { code: '051', namePt: 'Trapinch', priceBrl: 0.45 },
  { code: '052', namePt: 'Vibrava', priceBrl: 0.65 },
  { code: '053', namePt: 'Flygon', priceBrl: 1.10 },
  { code: '054', namePt: 'Gastly', priceBrl: 0.65 },
  { code: '055', namePt: 'Haunter', priceBrl: 0.90 },
  { code: '056', namePt: 'Mega Gengar ex', priceBrl: 15.00 },
  { code: '057', namePt: 'Murkrow', priceBrl: 0.45 },
  { code: '058', namePt: 'Honchkrow', priceBrl: 0.90 },
  { code: '059', namePt: 'Sableye', priceBrl: 0.80 },
  { code: '060', namePt: 'Carvanha', priceBrl: 0.45 },
  { code: '061', namePt: 'Mega Sharpedo ex', priceBrl: 9.00 },
  { code: '062', namePt: 'Seviper', priceBrl: 0.80 },
  { code: '063', namePt: 'Absol', priceBrl: 1.10 },
  { code: '064', namePt: 'Sandile', priceBrl: 0.45 },
  { code: '065', namePt: 'Krokorok', priceBrl: 0.65 },
  { code: '066', namePt: 'Krookodile', priceBrl: 1.10 },
  { code: '067', namePt: 'Toxel', priceBrl: 0.45 },
  { code: '068', namePt: 'Toxtricity', priceBrl: 1.00 },
  { code: '069', namePt: 'Eternatus', priceBrl: 1.60 },
  { code: '070', namePt: 'Empoleon ex', priceBrl: 5.50 },
  { code: '071', namePt: 'Bronzor', priceBrl: 0.45 },
  { code: '072', namePt: 'Bronzong', priceBrl: 0.85 },
  { code: '073', namePt: 'Togedemaru', priceBrl: 0.80 },
  { code: '074', namePt: 'Duraludon', priceBrl: 0.85 },
  { code: '075', namePt: 'Archaludon', priceBrl: 1.20 },
  { code: '076', namePt: 'Jigglypuff', priceBrl: 0.60 },
  { code: '077', namePt: 'Wigglytuff', priceBrl: 0.90 },
  { code: '078', namePt: 'Aipom', priceBrl: 0.45 },
  { code: '079', namePt: 'Ambipom', priceBrl: 0.85 },
  { code: '080', namePt: 'Smeargle', priceBrl: 0.85 },
  { code: '081', namePt: 'Zigzagoon', priceBrl: 0.45 },
  { code: '082', namePt: 'Linoone', priceBrl: 0.75 },
  { code: '083', namePt: 'Buneary', priceBrl: 0.50 },
  { code: '084', namePt: 'Mega Lopunny ex', priceBrl: 10.00 },
  { code: '085', namePt: 'Jaula de Batalha', priceBrl: 0.90 },
  { code: '086', namePt: 'Maçarico', priceBrl: 0.90 },
  { code: '087', namePt: 'Dawn', priceBrl: 1.00 },
  { code: '088', namePt: 'Vale Vertiginoso', priceBrl: 0.90 },
  { code: '089', namePt: 'Cuspidor de Fogo', priceBrl: 0.90 },
  { code: '090', namePt: 'Artimanha do Funesto', priceBrl: 0.90 },
  { code: '091', namePt: 'Sorvetão Jumbo', priceBrl: 0.90 },
  { code: '092', namePt: 'Capacete Punk', priceBrl: 0.90 },
  { code: '093', namePt: 'Pingente Sagrado', priceBrl: 0.90 },
  { code: '094', namePt: 'Fragmento Encantado', priceBrl: 0.90 },

  // Ilustrações Raras (095 a 107) e Raras Ultra (108 a 124)
  { code: '095', namePt: 'Ludicolo (IR)', priceBrl: 16.00 },
  { code: '096', namePt: 'Nymble (IR)', priceBrl: 14.00 },
  { code: '097', namePt: 'Dewgong (IR)', priceBrl: 15.00 },
  { code: '098', namePt: 'Piplup (IR)', priceBrl: 22.00 },
  { code: '099', namePt: 'Yamper (IR)', priceBrl: 18.00 },
  { code: '100', namePt: 'Zacian (IR)', priceBrl: 20.00 },
  { code: '101', namePt: 'Flygon (IR)', priceBrl: 17.00 },
  { code: '102', namePt: 'Wooper de Paldea (IR)', priceBrl: 16.00 },
  { code: '103', namePt: 'Toxtricity (IR)', priceBrl: 16.00 },
  { code: '104', namePt: 'Togedemaru (IR)', priceBrl: 15.00 },
  { code: '105', namePt: 'Wigglytuff (IR)', priceBrl: 15.00 },
  { code: '106', namePt: 'Meowth (IR)', priceBrl: 20.00 },
  { code: '107', namePt: 'Ambipom (IR)', priceBrl: 15.00 },
  { code: '108', namePt: 'Mega Heracross ex (UR)', priceBrl: 24.00 },
  { code: '109', namePt: 'Mega Charizard X ex (UR)', priceBrl: 42.00 },
  { code: '110', namePt: 'Oricorio ex (UR)', priceBrl: 18.00 },
  { code: '111', namePt: 'Rotom ex (UR)', priceBrl: 19.00 },
  { code: '112', namePt: 'Mismagius ex (UR)', priceBrl: 19.00 },
  { code: '113', namePt: 'Mega Sharpedo ex (UR)', priceBrl: 24.00 },
  { code: '114', namePt: 'Empoleon ex (UR)', priceBrl: 20.00 },
  { code: '115', namePt: 'Mega Lopunny ex (UR)', priceBrl: 26.00 },
  { code: '116', namePt: 'Jaula de Batalha (UR)', priceBrl: 16.00 },
  { code: '117', namePt: 'Maçarico (UR)', priceBrl: 16.00 },
  { code: '118', namePt: 'Dawn (UR)', priceBrl: 20.00 },
  { code: '119', namePt: 'Cuspidor de Fogo (UR)', priceBrl: 16.00 },
  { code: '120', namePt: 'Artimanha do Funesto (UR)', priceBrl: 16.00 },
  { code: '121', namePt: 'Capacete Punk (UR)', priceBrl: 16.00 },
  { code: '122', namePt: 'Pingente Sagrado (UR)', priceBrl: 16.00 },
  { code: '123', namePt: 'Substituição (UR)', priceBrl: 16.00 },
  { code: '124', namePt: 'Energia de Ignição (UR)', priceBrl: 18.00 },

  // Ilustrações Raras Especiais (125 a 129) e Mega Rara Hiper (130)
  { code: '125', namePt: 'Mega Charizard X ex (SIR)', priceBrl: 380.00 },
  { code: '126', namePt: 'Rotom ex (SIR)', priceBrl: 160.00 },
  { code: '127', namePt: 'Mega Sharpedo ex (SIR)', priceBrl: 210.00 },
  { code: '128', namePt: 'Mega Lopunny ex (SIR)', priceBrl: 220.00 },
  { code: '129', namePt: 'Dawn (SIR)', priceBrl: 145.00 },
  { code: '130', namePt: 'Mega Charizard X ex (HR)', priceBrl: 480.00 },
];

// =========================================================================
// ME01 — Megaevolução (188 cartas)
// =========================================================================
const OFFICIAL_MEGA_EVOLUTION_ENTRIES: OfficialEntry[] = [
  // Base / Treinadores (001 a 132)
  { code: '001', namePt: 'Bulbasaur', priceBrl: 0.70 },
  { code: '002', namePt: 'Ivysaur', priceBrl: 0.90 },
  { code: '003', namePt: 'Mega Venusaur ex', priceBrl: 14.00 },
  { code: '004', namePt: 'Exeggcute', priceBrl: 0.45 },
  { code: '005', namePt: 'Exeggutor', priceBrl: 0.85 },
  { code: '006', namePt: 'Tangela', priceBrl: 0.45 },
  { code: '007', namePt: 'Tangrowth', priceBrl: 0.90 },
  { code: '008', namePt: 'Chikorita', priceBrl: 0.45 },
  { code: '009', namePt: 'Bayleef', priceBrl: 0.65 },
  { code: '010', namePt: 'Meganium', priceBrl: 1.10 },
  { code: '011', namePt: 'Shuckle', priceBrl: 0.65 },
  { code: '012', namePt: 'Celebi', priceBrl: 1.50 },
  { code: '013', namePt: 'Seedot', priceBrl: 0.40 },
  { code: '014', namePt: 'Nuzleaf', priceBrl: 0.60 },
  { code: '015', namePt: 'Shiftry', priceBrl: 0.90 },
  { code: '016', namePt: 'Nincada', priceBrl: 0.45 },
  { code: '017', namePt: 'Ninjask', priceBrl: 0.85 },
  { code: '018', namePt: 'Dhelmise', priceBrl: 0.90 },
  { code: '019', namePt: 'Vulpix', priceBrl: 0.60 },
  { code: '020', namePt: 'Ninetales', priceBrl: 1.10 },
  { code: '021', namePt: 'Numel', priceBrl: 0.45 },
  { code: '022', namePt: 'Mega Camerupt ex', priceBrl: 8.50 },
  { code: '023', namePt: 'Litleo', priceBrl: 0.45 },
  { code: '024', namePt: 'Pyroar', priceBrl: 0.85 },
  { code: '025', namePt: 'Volcanion', priceBrl: 1.40 },
  { code: '026', namePt: 'Scorbunny', priceBrl: 0.45 },
  { code: '027', namePt: 'Raboot', priceBrl: 0.65 },
  { code: '028', namePt: 'Cinderace', priceBrl: 1.10 },
  { code: '029', namePt: 'Sizzlipede', priceBrl: 0.45 },
  { code: '030', namePt: 'Centiskorch', priceBrl: 0.85 },
  { code: '031', namePt: 'Chi-Yu', priceBrl: 1.60 },
  { code: '032', namePt: 'Mantine', priceBrl: 0.75 },
  { code: '033', namePt: 'Corphish', priceBrl: 0.45 },
  { code: '034', namePt: 'Kyogre', priceBrl: 1.80 },
  { code: '035', namePt: 'Snover', priceBrl: 0.45 },
  { code: '036', namePt: 'Mega Abomasnow ex', priceBrl: 8.00 },
  { code: '037', namePt: 'Clauncher', priceBrl: 0.45 },
  { code: '038', namePt: 'Clawitzer', priceBrl: 0.85 },
  { code: '039', namePt: 'Sobble', priceBrl: 0.45 },
  { code: '040', namePt: 'Drizzile', priceBrl: 0.65 },
  { code: '041', namePt: 'Inteleon', priceBrl: 1.10 },
  { code: '042', namePt: 'Snom', priceBrl: 0.45 },
  { code: '043', namePt: 'Frosmoth', priceBrl: 0.90 },
  { code: '044', namePt: 'Eiscue', priceBrl: 0.75 },
  { code: '045', namePt: 'Magnemite', priceBrl: 0.45 },
  { code: '046', namePt: 'Magneton', priceBrl: 0.75 },
  { code: '047', namePt: 'Magnezone', priceBrl: 1.10 },
  { code: '048', namePt: 'Raikou', priceBrl: 1.80 },
  { code: '049', namePt: 'Electrike', priceBrl: 0.45 },
  { code: '050', namePt: 'Mega Manectric ex', priceBrl: 8.50 },
  { code: '051', namePt: 'Pachirisu', priceBrl: 0.70 },
  { code: '052', namePt: 'Helioptile', priceBrl: 0.45 },
  { code: '053', namePt: 'Heliolisk', priceBrl: 0.85 },
  { code: '054', namePt: 'Abra', priceBrl: 0.50 },
  { code: '055', namePt: 'Kadabra', priceBrl: 0.75 },
  { code: '056', namePt: 'Alakazam', priceBrl: 1.30 },
  { code: '057', namePt: 'Jynx', priceBrl: 0.85 },
  { code: '058', namePt: 'Ralts', priceBrl: 0.55 },
  { code: '059', namePt: 'Kirlia', priceBrl: 0.75 },
  { code: '060', namePt: 'Mega Gardevoir ex', priceBrl: 15.00 },
  { code: '061', namePt: 'Shedinja', priceBrl: 0.80 },
  { code: '062', namePt: 'Spoink', priceBrl: 0.45 },
  { code: '063', namePt: 'Grumpig', priceBrl: 0.85 },
  { code: '064', namePt: 'Xerneas', priceBrl: 1.50 },
  { code: '065', namePt: 'Greavard', priceBrl: 0.45 },
  { code: '066', namePt: 'Houndstone', priceBrl: 0.85 },
  { code: '067', namePt: 'Gimmighoul', priceBrl: 0.65 },
  { code: '068', namePt: 'Sandshrew', priceBrl: 0.45 },
  { code: '069', namePt: 'Sandslash', priceBrl: 0.85 },
  { code: '070', namePt: 'Onix', priceBrl: 0.50 },
  { code: '071', namePt: 'Tyrogue', priceBrl: 0.45 },
  { code: '072', namePt: 'Makuhita', priceBrl: 0.45 },
  { code: '073', namePt: 'Hariyama', priceBrl: 0.85 },
  { code: '074', namePt: 'Lunatone', priceBrl: 0.75 },
  { code: '075', namePt: 'Solrock', priceBrl: 0.75 },
  { code: '076', namePt: 'Riolu', priceBrl: 0.60 },
  { code: '077', namePt: 'Mega Lucario ex', priceBrl: 15.00 },
  { code: '078', namePt: 'Croagunk', priceBrl: 0.45 },
  { code: '079', namePt: 'Toxicroak', priceBrl: 0.85 },
  { code: '080', namePt: 'Marshadow', priceBrl: 1.30 },
  { code: '081', namePt: 'Stonjourner', priceBrl: 0.85 },
  { code: '082', namePt: 'Nacli', priceBrl: 0.45 },
  { code: '083', namePt: 'Naclstack', priceBrl: 0.65 },
  { code: '084', namePt: 'Garganacl', priceBrl: 1.00 },
  { code: '085', namePt: 'Crawdaunt', priceBrl: 0.85 },
  { code: '086', namePt: 'Mega Absol ex', priceBrl: 10.00 },
  { code: '087', namePt: 'Spiritomb', priceBrl: 0.85 },
  { code: '088', namePt: 'Yveltal', priceBrl: 1.50 },
  { code: '089', namePt: 'Nickit', priceBrl: 0.45 },
  { code: '090', namePt: 'Thievul', priceBrl: 0.85 },
  { code: '091', namePt: 'Shroodle', priceBrl: 0.45 },
  { code: '092', namePt: 'Grafaiai', priceBrl: 0.85 },
  { code: '093', namePt: 'Steelix', priceBrl: 1.10 },
  { code: '094', namePt: 'Mega Mawile ex', priceBrl: 9.00 },
  { code: '095', namePt: 'Dialga', priceBrl: 1.80 },
  { code: '096', namePt: 'Tinkatink', priceBrl: 0.50 },
  { code: '097', namePt: 'Tinkatuff', priceBrl: 0.70 },
  { code: '098', namePt: 'Tinkaton', priceBrl: 1.20 },
  { code: '099', namePt: 'Gholdengo', priceBrl: 1.40 },
  { code: '100', namePt: 'Mega Latias ex', priceBrl: 12.00 },
  { code: '101', namePt: 'Latios', priceBrl: 1.50 },
  { code: '102', namePt: 'Spearow', priceBrl: 0.40 },
  { code: '103', namePt: 'Fearow', priceBrl: 0.75 },
  { code: '104', namePt: 'Mega Kangaskhan ex', priceBrl: 9.00 },
  { code: '105', namePt: 'Delibird', priceBrl: 0.65 },
  { code: '106', namePt: 'Miltank', priceBrl: 0.80 },
  { code: '107', namePt: 'Buneary', priceBrl: 0.50 },
  { code: '108', namePt: 'Lopunny', priceBrl: 0.85 },
  { code: '109', namePt: 'Yungoos', priceBrl: 0.40 },
  { code: '110', namePt: 'Gumshoos', priceBrl: 0.75 },
  { code: '111', namePt: 'Stufful', priceBrl: 0.45 },
  { code: '112', namePt: 'Bewear', priceBrl: 0.85 },
  { code: '113', namePt: 'Traquinagem da Acerola', priceBrl: 1.00 },
  { code: '114', namePt: 'Ordem da Chefia (Ghetsis)', priceBrl: 1.10 },
  { code: '115', namePt: 'Substituição de Energia', priceBrl: 0.90 },
  { code: '116', namePt: 'Gongo de Luta', priceBrl: 0.90 },
  { code: '117', namePt: 'Floresta da Vitalidade', priceBrl: 0.90 },
  { code: '118', namePt: 'Defensor Férreo', priceBrl: 0.90 },
  { code: '119', namePt: 'Determinação da Lílian', priceBrl: 1.10 },
  { code: '120', namePt: 'Barganha do Ten. Surge', priceBrl: 1.00 },
  { code: '121', namePt: 'Megassinal', priceBrl: 0.90 },
  { code: '122', namePt: 'Jardim Misterioso', priceBrl: 0.90 },
  { code: '123', namePt: 'Dama do Centro Pokémon', priceBrl: 0.90 },
  { code: '124', namePt: 'Suplemento Premium Pro', priceBrl: 1.20 },
  { code: '125', namePt: 'Doce Raro', priceBrl: 0.90 },
  { code: '126', namePt: 'Repelente', priceBrl: 0.70 },
  { code: '127', namePt: 'Ruínas Arriscadas', priceBrl: 0.90 },
  { code: '128', namePt: 'Relógio Insólito', priceBrl: 0.90 },
  { code: '129', namePt: 'Praia de Surfista', priceBrl: 0.90 },
  { code: '130', namePt: 'Substituição', priceBrl: 0.60 },
  { code: '131', namePt: 'Ultra Bola', priceBrl: 0.90 },
  { code: '132', namePt: 'Compaixão do Wally', priceBrl: 1.00 },

  // Ilustrações Raras (133 a 154) e Raras Ultra (155 a 176)
  { code: '133', namePt: 'Bulbasaur (IR)', priceBrl: 28.00 },
  { code: '134', namePt: 'Ivysaur (IR)', priceBrl: 22.00 },
  { code: '135', namePt: 'Exeggutor (IR)', priceBrl: 15.00 },
  { code: '136', namePt: 'Shuckle (IR)', priceBrl: 16.00 },
  { code: '137', namePt: 'Ninjask (IR)', priceBrl: 15.00 },
  { code: '138', namePt: 'Vulpix (IR)', priceBrl: 20.00 },
  { code: '139', namePt: 'Litleo (IR)', priceBrl: 15.00 },
  { code: '140', namePt: 'Snover (IR)', priceBrl: 14.00 },
  { code: '141', namePt: 'Clawitzer (IR)', priceBrl: 16.00 },
  { code: '142', namePt: 'Inteleon (IR)', priceBrl: 18.00 },
  { code: '143', namePt: 'Helioptile (IR)', priceBrl: 14.00 },
  { code: '144', namePt: 'Shedinja (IR)', priceBrl: 16.00 },
  { code: '145', namePt: 'Houndstone (IR)', priceBrl: 16.00 },
  { code: '146', namePt: 'Marshadow (IR)', priceBrl: 20.00 },
  { code: '147', namePt: 'Garganacl (IR)', priceBrl: 15.00 },
  { code: '148', namePt: 'Spiritomb (IR)', priceBrl: 16.00 },
  { code: '149', namePt: 'Shroodle (IR)', priceBrl: 15.00 },
  { code: '150', namePt: 'Steelix (IR)', priceBrl: 22.00 },
  { code: '151', namePt: 'Spearow (IR)', priceBrl: 14.00 },
  { code: '152', namePt: 'Delibird (IR)', priceBrl: 16.00 },
  { code: '153', namePt: 'Gumshoos (IR)', priceBrl: 14.00 },
  { code: '154', namePt: 'Stufful (IR)', priceBrl: 17.00 },
  { code: '155', namePt: 'Mega Venusaur ex (UR)', priceBrl: 28.00 },
  { code: '156', namePt: 'Mega Camerupt ex (UR)', priceBrl: 22.00 },
  { code: '157', namePt: 'Mega Abomasnow ex (UR)', priceBrl: 21.00 },
  { code: '158', namePt: 'Mega Manectric ex (UR)', priceBrl: 22.00 },
  { code: '159', namePt: 'Mega Gardevoir ex (UR)', priceBrl: 34.00 },
  { code: '160', namePt: 'Mega Lucario ex (UR)', priceBrl: 34.00 },
  { code: '161', namePt: 'Mega Absol ex (UR)', priceBrl: 25.00 },
  { code: '162', namePt: 'Mega Mawile ex (UR)', priceBrl: 23.00 },
  { code: '163', namePt: 'Mega Latias ex (UR)', priceBrl: 28.00 },
  { code: '164', namePt: 'Mega Kangaskhan ex (UR)', priceBrl: 23.00 },
  { code: '165', namePt: 'Traquinagem da Acerola (UR)', priceBrl: 18.00 },
  { code: '166', namePt: 'Balão de Ar (UR)', priceBrl: 16.00 },
  { code: '167', namePt: 'Poffin de Colega (UR)', priceBrl: 16.00 },
  { code: '168', namePt: 'Gongo de Luta (UR)', priceBrl: 16.00 },
  { code: '169', namePt: 'Determinação da Lílian (UR)', priceBrl: 20.00 },
  { code: '170', namePt: 'Barganha do Ten. Surge (UR)', priceBrl: 18.00 },
  { code: '171', namePt: 'Megassinal (UR)', priceBrl: 16.00 },
  { code: '172', namePt: 'Jardim Misterioso (UR)', priceBrl: 16.00 },
  { code: '173', namePt: 'Maca Noturna (UR)', priceBrl: 16.00 },
  { code: '174', namePt: 'Suplemento Premium Pro (UR)', priceBrl: 18.00 },
  { code: '175', namePt: 'Doce Raro (UR)', priceBrl: 16.00 },
  { code: '176', namePt: 'Compaixão do Wally (UR)', priceBrl: 18.00 },

  // Ilustrações Raras Especiais (177 a 186) e Mega Raras Hiper (187 a 188)
  { code: '177', namePt: 'Mega Venusaur ex (SIR)', priceBrl: 280.00 },
  { code: '178', namePt: 'Mega Gardevoir ex (SIR)', priceBrl: 340.00 },
  { code: '179', namePt: 'Mega Lucario ex (SIR)', priceBrl: 330.00 },
  { code: '180', namePt: 'Mega Absol ex (SIR)', priceBrl: 210.00 },
  { code: '181', namePt: 'Mega Latias ex (SIR)', priceBrl: 260.00 },
  { code: '182', namePt: 'Mega Kangaskhan ex (SIR)', priceBrl: 190.00 },
  { code: '183', namePt: 'Traquinagem da Acerola (SIR)', priceBrl: 140.00 },
  { code: '184', namePt: 'Determinação da Lílian (SIR)', priceBrl: 165.00 },
  { code: '185', namePt: 'Barganha do Ten. Surge (SIR)', priceBrl: 135.00 },
  { code: '186', namePt: 'Compaixão do Wally (SIR)', priceBrl: 130.00 },
  { code: '187', namePt: 'Mega Gardevoir ex (HR)', priceBrl: 450.00 },
  { code: '188', namePt: 'Mega Lucario ex (HR)', priceBrl: 440.00 },
];

// =========================================================================
// ME04 — Megaevolução — Caos Ascendente (122 cartas)
// =========================================================================
const OFFICIAL_ASCENDING_CHAOS_ENTRIES: OfficialEntry[] = [
  // Base / Treinadores / Energias (001 a 086)
  { code: '001', namePt: 'Weedle', priceBrl: 0.40 },
  { code: '002', namePt: 'Kakuna', priceBrl: 0.45 },
  { code: '003', namePt: 'Beedrill ex', priceBrl: 4.50 },
  { code: '004', namePt: 'Carnivine', priceBrl: 0.70 },
  { code: '005', namePt: 'Chespin', priceBrl: 0.45 },
  { code: '006', namePt: 'Quilladin', priceBrl: 0.65 },
  { code: '007', namePt: 'Chesnaught', priceBrl: 1.10 },
  { code: '008', namePt: 'Vulpix', priceBrl: 0.60 },
  { code: '009', namePt: 'Ninetales', priceBrl: 1.10 },
  { code: '010', namePt: 'Ho-Oh', priceBrl: 1.80 },
  { code: '011', namePt: 'Fennekin', priceBrl: 0.50 },
  { code: '012', namePt: 'Braixen', priceBrl: 0.75 },
  { code: '013', namePt: 'Delphox', priceBrl: 1.20 },
  { code: '014', namePt: 'Litleo', priceBrl: 0.45 },
  { code: '015', namePt: 'Mega Pyroar ex', priceBrl: 9.00 },
  { code: '016', namePt: 'Remoraid', priceBrl: 0.45 },
  { code: '017', namePt: 'Octillery', priceBrl: 0.85 },
  { code: '018', namePt: 'Delibird', priceBrl: 0.65 },
  { code: '019', namePt: 'Keldeo', priceBrl: 1.30 },
  { code: '020', namePt: 'Froakie', priceBrl: 0.65 },
  { code: '021', namePt: 'Frogadier', priceBrl: 0.85 },
  { code: '022', namePt: 'Mega Greninja ex', priceBrl: 16.00 },
  { code: '023', namePt: 'Bergmite', priceBrl: 0.45 },
  { code: '024', namePt: 'Avalugg', priceBrl: 0.85 },
  { code: '025', namePt: 'Wimpod', priceBrl: 0.45 },
  { code: '026', namePt: 'Golisopod', priceBrl: 1.10 },
  { code: '027', namePt: 'Mareep', priceBrl: 0.50 },
  { code: '028', namePt: 'Flaaffy', priceBrl: 0.70 },
  { code: '029', namePt: 'Ampharos', priceBrl: 1.10 },
  { code: '030', namePt: 'Emolga', priceBrl: 0.75 },
  { code: '031', namePt: 'Deoxys', priceBrl: 1.60 },
  { code: '032', namePt: 'Deoxys', priceBrl: 1.60 },
  { code: '033', namePt: 'Deoxys', priceBrl: 1.60 },
  { code: '034', namePt: 'Deoxys', priceBrl: 1.60 },
  { code: '035', namePt: 'Mega Floette ex', priceBrl: 10.00 },
  { code: '036', namePt: 'Espurr', priceBrl: 0.45 },
  { code: '037', namePt: 'Meowstic', priceBrl: 0.85 },
  { code: '038', namePt: 'Phantump', priceBrl: 0.45 },
  { code: '039', namePt: 'Trevenant', priceBrl: 0.90 },
  { code: '040', namePt: 'Pumpkaboo', priceBrl: 0.45 },
  { code: '041', namePt: 'Gourgeist ex', priceBrl: 4.50 },
  { code: '042', namePt: 'Xerneas', priceBrl: 1.50 },
  { code: '043', namePt: 'Sudowoodo', priceBrl: 0.75 },
  { code: '044', namePt: 'Phanpy', priceBrl: 0.45 },
  { code: '045', namePt: 'Donphan', priceBrl: 0.85 },
  { code: '046', namePt: 'Baltoy', priceBrl: 0.45 },
  { code: '047', namePt: 'Claydol', priceBrl: 0.85 },
  { code: '048', namePt: 'Mega Gallade ex', priceBrl: 11.00 },
  { code: '049', namePt: 'Zubat', priceBrl: 0.40 },
  { code: '050', namePt: 'Golbat', priceBrl: 0.65 },
  { code: '051', namePt: 'Crobat', priceBrl: 1.10 },
  { code: '052', namePt: 'Qwilfish', priceBrl: 0.70 },
  { code: '053', namePt: 'Stunky', priceBrl: 0.45 },
  { code: '054', namePt: 'Skuntank', priceBrl: 0.85 },
  { code: '055', namePt: 'Krookodile ex', priceBrl: 4.80 },
  { code: '056', namePt: 'Trubbish', priceBrl: 0.45 },
  { code: '057', namePt: 'Garbodor', priceBrl: 0.85 },
  { code: '058', namePt: 'Skrelp', priceBrl: 0.45 },
  { code: '059', namePt: 'Beldum', priceBrl: 0.55 },
  { code: '060', namePt: 'Metang', priceBrl: 0.75 },
  { code: '061', namePt: 'Metagross', priceBrl: 1.30 },
  { code: '062', namePt: 'Ferroseed', priceBrl: 0.45 },
  { code: '063', namePt: 'Ferrothorn', priceBrl: 0.85 },
  { code: '064', namePt: 'Cobalion ex', priceBrl: 5.00 },
  { code: '065', namePt: 'Mega Dragalge ex', priceBrl: 8.50 },
  { code: '066', namePt: 'Goomy', priceBrl: 0.50 },
  { code: '067', namePt: 'Sliggoo', priceBrl: 0.70 },
  { code: '068', namePt: 'Goodra', priceBrl: 1.20 },
  { code: '069', namePt: 'Tauros', priceBrl: 0.75 },
  { code: '070', namePt: 'Patrat', priceBrl: 0.40 },
  { code: '071', namePt: 'Watchog', priceBrl: 0.75 },
  { code: '072', namePt: 'Minccino', priceBrl: 0.50 },
  { code: '073', namePt: 'Cinccino ex', priceBrl: 4.20 },
  { code: '074', namePt: 'Apólice de Adversidade', priceBrl: 0.90 },
  { code: '075', namePt: 'Floette Ange', priceBrl: 0.90 },
  { code: '076', namePt: 'Tranquilidade do AZ', priceBrl: 1.00 },
  { code: '077', namePt: 'Emma', priceBrl: 1.00 },
  { code: '078', namePt: 'Rede Grande de Arrasto', priceBrl: 0.90 },
  { code: '079', namePt: 'Philippe', priceBrl: 0.90 },
  { code: '080', namePt: 'Torre Prisma', priceBrl: 0.90 },
  { code: '081', namePt: 'Show da Roxie', priceBrl: 1.00 },
  { code: '082', namePt: 'Cartão Vermelho Especial', priceBrl: 0.90 },
  { code: '083', namePt: 'Tomo da Transformação', priceBrl: 0.90 },
  { code: '084', namePt: 'Energia Borbulhante', priceBrl: 1.10 },
  { code: '085', namePt: 'Energia Magnética', priceBrl: 1.10 },
  { code: '086', namePt: 'Energia Nitro', priceBrl: 1.10 },

  // Ilustrações Raras (087 a 097) e Raras Ultra (098 a 115)
  { code: '087', namePt: 'Chespin (IR)', priceBrl: 17.00 },
  { code: '088', namePt: 'Froakie (IR)', priceBrl: 24.00 },
  { code: '089', namePt: 'Frogadier (IR)', priceBrl: 20.00 },
  { code: '090', namePt: 'Ampharos (IR)', priceBrl: 18.00 },
  { code: '091', namePt: 'Xerneas (IR)', priceBrl: 22.00 },
  { code: '092', namePt: 'Claydol (IR)', priceBrl: 15.00 },
  { code: '093', namePt: 'Crobat (IR)', priceBrl: 16.00 },
  { code: '094', namePt: 'Metang (IR)', priceBrl: 16.00 },
  { code: '095', namePt: 'Sliggoo (IR)', priceBrl: 15.00 },
  { code: '096', namePt: 'Tauros (IR)', priceBrl: 15.00 },
  { code: '097', namePt: 'Watchog (IR)', priceBrl: 14.00 },
  { code: '098', namePt: 'Beedrill ex (UR)', priceBrl: 19.00 },
  { code: '099', namePt: 'Mega Pyroar ex (UR)', priceBrl: 23.00 },
  { code: '100', namePt: 'Mega Greninja ex (UR)', priceBrl: 36.00 },
  { code: '101', namePt: 'Mega Floette ex (UR)', priceBrl: 25.00 },
  { code: '102', namePt: 'Gourgeist ex (UR)', priceBrl: 19.00 },
  { code: '103', namePt: 'Cobalion ex (UR)', priceBrl: 20.00 },
  { code: '104', namePt: 'Mega Dragalge ex (UR)', priceBrl: 22.00 },
  { code: '105', namePt: 'Cinccino ex (UR)', priceBrl: 18.00 },
  { code: '106', namePt: 'Tranquilidade do AZ (UR)', priceBrl: 18.00 },
  { code: '107', namePt: 'Emma (UR)', priceBrl: 18.00 },
  { code: '108', namePt: 'Recuperação de Energia (UR)', priceBrl: 16.00 },
  { code: '109', namePt: 'Sorvetão Jumbo (UR)', priceBrl: 16.00 },
  { code: '110', namePt: 'Philippe (UR)', priceBrl: 16.00 },
  { code: '111', namePt: 'Torre Prisma (UR)', priceBrl: 16.00 },
  { code: '112', namePt: 'Show da Roxie (UR)', priceBrl: 18.00 },
  { code: '113', namePt: 'Cartão Vermelho Especial (UR)', priceBrl: 16.00 },
  { code: '114', namePt: 'Praia de Surfista (UR)', priceBrl: 16.00 },
  { code: '115', namePt: 'Sucateador de Ferramentas (UR)', priceBrl: 16.00 },

  // Ilustrações Raras Especiais (116 a 121) e Mega Rara Hiper (122)
  { code: '116', namePt: 'Mega Greninja ex (SIR)', priceBrl: 340.00 },
  { code: '117', namePt: 'Mega Floette ex (SIR)', priceBrl: 220.00 },
  { code: '118', namePt: 'Mega Dragalge ex (SIR)', priceBrl: 185.00 },
  { code: '119', namePt: 'Cinccino ex (SIR)', priceBrl: 145.00 },
  { code: '120', namePt: 'Tranquilidade do AZ (SIR)', priceBrl: 140.00 },
  { code: '121', namePt: 'Show da Roxie (SIR)', priceBrl: 150.00 },
  { code: '122', namePt: 'Mega Greninja ex (HR)', priceBrl: 460.00 },
];

const THIRTY_YEARS_CARDS: PokemonCardItem[] = OFFICIAL_30TH_ENTRIES.map((item, idx) => {
  const slot = idx + 1;
  const rawName = String(item.namePt);
  const displayCode = item.code;
  const isClassic = item.code.startsWith('C ');
  const isPromo = item.code.startsWith('MEP ');
  const isEnergy = item.namePt === 'Energia Básica';

  return {
    id: `30y-${slot}-${item.code.replace(/\s+/g, '-')}`,
    setId: '30th-celebration-ptbr',
    albumSlot: slot,
    cardCode: displayCode,
    cardNumber: isClassic || isPromo ? displayCode : isEnergy ? `${displayCode} (Energia)` : `${displayCode}/128`,
    namePt: rawName,
    nameEn: rawName,
    imageUrl: createCardArtUri(
      slot,
      displayCode,
      rawName,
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

const ASCENDED_HEROES_CARDS: PokemonCardItem[] = OFFICIAL_ASCENDED_HEROES_ENTRIES.map(
  (item, idx) => {
    const slot = idx + 1;
    const isHyper = slot >= 294;
    const isSpecial = slot >= 275 && slot <= 293;
    const isRareArt = slot >= 218 && slot <= 274;

    const accentColor = isHyper
      ? '#FACC15'
      : isSpecial
      ? '#F472B6'
      : isRareArt
      ? '#38BDF8'
      : '#FBBF24';

    const bgStart = isHyper
      ? '#451A02'
      : isSpecial
      ? '#312E81'
      : isRareArt
      ? '#0F172A'
      : '#1E1B4B';

    const bgEnd = isHyper
      ? '#92400E'
      : isSpecial
      ? '#6D28D9'
      : isRareArt
      ? '#1E3A8A'
      : '#312E81';

    return {
      id: `ah-${slot}-${item.code}`,
      setId: 'herois-excelsos',
      albumSlot: slot,
      cardCode: item.code,
      cardNumber: `${item.code}/295`,
      namePt: item.namePt,
      nameEn: item.namePt,
      imageUrl: createCardArtUri(
        slot,
        `${item.code}/295`,
        item.namePt,
        accentColor,
        bgStart,
        bgEnd,
        'HERÓIS EXCELSOS'
      ),
      priceUsd: brl(item.priceBrl),
      owned: false,
      quantity: 0,
    };
  }
);

const PHANTASMAL_FLAMES_CARDS: PokemonCardItem[] = OFFICIAL_PHANTASMAL_FLAMES_ENTRIES.map(
  (item, idx) => {
    const slot = idx + 1;
    const isHyper = slot === 130;
    const isSpecial = slot >= 125 && slot <= 129;
    const isRareArt = slot >= 95 && slot <= 124;

    const accentColor = isHyper
      ? '#FACC15'
      : isSpecial
      ? '#FB7185'
      : isRareArt
      ? '#F97316'
      : '#E879F9';

    const bgStart = isHyper
      ? '#451A03'
      : isSpecial
      ? '#4C0519'
      : isRareArt
      ? '#431407'
      : '#1E1B4B';

    const bgEnd = isHyper
      ? '#92400E'
      : isSpecial
      ? '#881337'
      : isRareArt
      ? '#9A3412'
      : '#3B0764';

    return {
      id: `pf-${slot}-${item.code}`,
      setId: 'fogo-fantasmagorico',
      albumSlot: slot,
      cardCode: item.code,
      cardNumber: `${item.code}/130`,
      namePt: item.namePt,
      nameEn: item.namePt,
      imageUrl: createCardArtUri(
        slot,
        `${item.code}/130`,
        item.namePt,
        accentColor,
        bgStart,
        bgEnd,
        'FOGO FANTASMAGÓRICO'
      ),
      priceUsd: brl(item.priceBrl),
      owned: false,
      quantity: 0,
    };
  }
);

const MEGA_EVOLUTION_CARDS: PokemonCardItem[] = OFFICIAL_MEGA_EVOLUTION_ENTRIES.map(
  (item, idx) => {
    const slot = idx + 1;
    const isHyper = slot >= 187;
    const isSpecial = slot >= 177 && slot <= 186;
    const isRareArt = slot >= 133 && slot <= 176;

    const accentColor = isHyper
      ? '#FACC15'
      : isSpecial
      ? '#38BDF8'
      : isRareArt
      ? '#A78BFA'
      : '#22D3EE';

    const bgStart = isHyper
      ? '#451A03'
      : isSpecial
      ? '#0F172A'
      : isRareArt
      ? '#1E1B4B'
      : '#082F49';

    const bgEnd = isHyper
      ? '#92400E'
      : isSpecial
      ? '#0369A1'
      : isRareArt
      ? '#4C1D95'
      : '#1E3A8A';

    return {
      id: `me01-${slot}-${item.code}`,
      setId: 'megaevolucao-me01',
      albumSlot: slot,
      cardCode: item.code,
      cardNumber: `${item.code}/188`,
      namePt: item.namePt,
      nameEn: item.namePt,
      imageUrl: createCardArtUri(
        slot,
        `${item.code}/188`,
        item.namePt,
        accentColor,
        bgStart,
        bgEnd,
        'MEGAEVOLUÇÃO • ME01'
      ),
      priceUsd: brl(item.priceBrl),
      owned: false,
      quantity: 0,
    };
  }
);

const ASCENDING_CHAOS_CARDS: PokemonCardItem[] = OFFICIAL_ASCENDING_CHAOS_ENTRIES.map(
  (item, idx) => {
    const slot = idx + 1;
    const isHyper = slot >= 122;
    const isSpecial = slot >= 116 && slot <= 121;
    const isRareArt = slot >= 87 && slot <= 115;

    const accentColor = isHyper
      ? '#FACC15'
      : isSpecial
      ? '#F472B6'
      : isRareArt
      ? '#38BDF8'
      : '#818CF8';

    const bgStart = isHyper
      ? '#451A03'
      : isSpecial
      ? '#312E81'
      : isRareArt
      ? '#0F172A'
      : '#1E1B4B';

    const bgEnd = isHyper
      ? '#92400E'
      : isSpecial
      ? '#6D28D9'
      : isRareArt
      ? '#1E3A8A'
      : '#3730A3';

    return {
      id: `me04-${slot}-${item.code}`,
      setId: 'caos-ascendente-me04',
      albumSlot: slot,
      cardCode: item.code,
      cardNumber: `${item.code}/122`,
      namePt: item.namePt,
      nameEn: item.namePt,
      imageUrl: createCardArtUri(
        slot,
        `${item.code}/122`,
        item.namePt,
        accentColor,
        bgStart,
        bgEnd,
        'CAOS ASCENDENTE • ME04'
      ),
      priceUsd: brl(item.priceBrl),
      owned: false,
      quantity: 0,
    };
  }
);

export const INITIAL_CARDS: PokemonCardItem[] = [
  ...THIRTY_YEARS_CARDS,
  /* Coleções pausadas — reative junto com CARD_SETS.
  ...SET_151_CARDS,
  ...PITCH_BLACK_CARDS,
  ...PERFECT_ORDER_CARDS,
  ...ASCENDED_HEROES_CARDS,
  ...PHANTASMAL_FLAMES_CARDS,
  ...MEGA_EVOLUTION_CARDS,
  ...ASCENDING_CHAOS_CARDS,
  */
];