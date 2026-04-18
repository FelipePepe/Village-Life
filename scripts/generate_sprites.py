"""
Medieval Village Sprite + Tilemap Generator
Outputs:
  public/sprites/agent-{id}.png  (16x16 scaled ×6)
  public/sprites/spritesheet.png (all agents in a row, with labels)
  public/tileset/village_map.png (village tilemap preview)
"""

from PIL import Image, ImageDraw, ImageFont
import os

OUT_SPRITES = os.path.join(os.path.dirname(__file__), "../public/sprites")
OUT_TILESET = os.path.join(os.path.dirname(__file__), "../public/tileset")
SCALE = 6  # 16x16 → 96x96

# ─────────────────────────────────────────────
#  PALETTE
# ─────────────────────────────────────────────
SK = (245, 192, 154)   # skin
SS = (212, 149, 110)   # skin shadow
HR = (45,  27,  14)    # dark hair
EY = (17,  17,  34)    # eyes
WH = (255, 255, 255)   # white
MO = (176, 96,  64)    # mouth
PN = (60,  50,  90)    # pants dark
SH = (20,  20,  20)    # shoes

_ = None  # transparent

# ─────────────────────────────────────────────
#  BASE 16×16 CHARACTER
# ─────────────────────────────────────────────
def base_pixels(primary, accent):
    P = primary
    A = accent
    grid = [
        [_,_,_,_,HR,HR,HR,HR,HR,HR,HR,HR,_,_,_,_],  # 0
        [_,_,_,HR,HR,HR,HR,HR,HR,HR,HR,HR,HR,_,_,_], # 1
        [_,_,HR,HR,SK,SK,SK,SK,SK,SK,SK,SK,HR,HR,_,_],# 2
        [_,_,HR,SK,SK,EY,EY,SK,SK,EY,EY,SK,SK,HR,_,_],#3
        [_,_,HR,SK,SK,EY,WH,SK,SK,EY,WH,SK,SK,HR,_,_],#4
        [_,_,HR,SK,SK,SK,SK,SK,SK,SK,SK,SK,SK,HR,_,_],#5
        [_,_,HR,SK,SS,SK,MO,SK,SK,MO,SK,SS,SK,HR,_,_],#6
        [_,_,_,HR,SK,SK,SK,SK,SK,SK,SK,SK,HR,_,_,_], # 7
        [_,_,_,_,P, P, P, P, P, P, P, P, _,_,_,_],  # 8 collar
        [_,_,A, A, A, A, P, P, P, P, A, A, A, A,_,_],# 9
        [_,_,A, A, A, A, P, P, P, P, A, A, A, A,_,_],# 10
        [_,_,SK,A, A, P, P, P, P, P, P, A, A,SK,_,_],# 11
        [_,_,_,_,PN,PN,PN,PN,PN,PN,PN,PN,_,_,_,_],  # 12
        [_,_,_,_,PN,PN,_,_,_,_,PN,PN,_,_,_,_],       # 13
        [_,_,_,_,SH,SH,_,_,_,_,SH,SH,_,_,_,_],       # 14
        [_,_,_,_,_,_,_,_,_,_,_,_,_,_,_,_],           # 15
    ]
    return grid

# ─────────────────────────────────────────────
#  AGENTS  (id, name, primary, accent, accessories)
#  accessories: list of (col, row, color)
# ─────────────────────────────────────────────
GD = (255, 215,   0)   # gold
RD = (220,  50,  50)   # red
BR = (139,  90,  43)   # brown (leather)
GN = ( 60, 140,  60)   # green
BL = ( 50,  80, 200)   # blue
IV = (220, 205, 170)   # ivory
GY = (140, 140, 140)   # grey metal
OR = (210, 100,  10)   # orange
PU = (130,  60, 180)   # purple
LB = (100, 180, 220)   # light blue

AGENTS = [
    {
        "id": "blacksmith",
        "name": "Aldric\nHerrero",
        "emoji": "🔨",
        "primary":  (80,  60,  40),
        "accent":   (180, 100,  30),
        "pants":    (50,  40,  30),
        "accessories": [
            # Leather apron over shirt
            (5, 8, BR), (6, 8, BR), (7, 8, BR), (8, 8, BR), (9, 8, BR), (10, 8, BR),
            (5, 9, BR), (6, 9, BR), (9, 9, BR), (10, 9, BR),
            (5,10, BR), (6,10, BR), (9,10, BR), (10,10, BR),
            (5,11, BR), (6,11, BR), (9,11, BR), (10,11, BR),
            # Hammer in right hand
            (11, 9, GY), (12, 8, GY), (13, 7, GY),
            (11,10, GY),
        ],
        "hair": (30, 20, 10),
    },
    {
        "id": "innkeeper",
        "name": "Mara\nTabernera",
        "emoji": "🍺",
        "primary":  (160,  60,  20),
        "accent":   (220, 160,  60),
        "pants":    (80,  40,  20),
        "accessories": [
            # Headscarf / bonnet
            (3, 0, WH), (4, 0, WH), (5, 0, WH), (6, 0, WH),
            (7, 0, WH), (8, 0, WH), (9, 0, WH),(10, 0, WH),(11, 0, WH),(12, 0, WH),
            (3, 1, WH), (12, 1, WH),
            # Mug in hand
            (11,10, GY),(12,10, GY),(13,10, GY),
            (11,11, GY),(13,11, GY),
            (11,12, GY),(12,12, GY),(13,12, GY),
        ],
        "hair": (80, 40, 10),
    },
    {
        "id": "farmer",
        "name": "Clem\nGranjero",
        "emoji": "🌾",
        "primary":  (100, 140,  50),
        "accent":   (200, 180,  80),
        "pants":    (80,  60,  30),
        "accessories": [
            # Straw hat
            (4, 0, (220,190,100)),(5, 0, (220,190,100)),(6, 0, (220,190,100)),
            (7, 0, (220,190,100)),(8, 0, (220,190,100)),(9, 0, (220,190,100)),(10, 0, (220,190,100)),
            (2, 1, (220,190,100)),(3, 1, (220,190,100)),(11, 1, (220,190,100)),(12, 1, (220,190,100)),
            (2, 2, (220,190,100)),(12, 2, (220,190,100)),
            # Pitchfork in hand
            (11, 8, BR),(11, 9, BR),(11,10, BR),(11,11, BR),(11,12, BR),(11,13, BR),
            (10, 8, GY),(12, 8, GY),(10, 9, GY),(12, 9, GY),
        ],
        "hair": (60, 40, 20),
    },
    {
        "id": "guard",
        "name": "Rodric\nGuardia",
        "emoji": "⚔️",
        "primary":  (80,  90, 110),
        "accent":   (180, 190, 200),
        "pants":    (60,  65,  80),
        "accessories": [
            # Helmet
            (4, 0, GY),(5, 0, GY),(6, 0, GY),(7, 0, GY),(8, 0, GY),(9, 0, GY),(10, 0, GY),
            (3, 1, GY),(11, 1, GY),
            (4, 2, GY),(10, 2, GY),
            # Nose guard down face center
            (7, 3, GY),(7, 4, GY),(7, 5, GY),
            # Sword in hand
            (12, 8, GY),(12, 9, GY),(12,10, GY),(12,11, GY),(12,12, GY),
            (11,10, BR),(13,10, BR),  # crossguard
        ],
        "hair": (40, 40, 40),
    },
    {
        "id": "merchant",
        "name": "Isela\nMercader",
        "emoji": "💰",
        "primary":  (140,  60, 160),
        "accent":   (220, 180,  50),
        "pants":    (80,  40,  90),
        "accessories": [
            # Fancy hat with feather
            (4, 0, PU),(5, 0, PU),(6, 0, PU),(7, 0, PU),(8, 0, PU),(9, 0, PU),(10, 0, PU),
            (3, 1, PU),(11, 1, PU),
            # Feather
            (11, 0, WH),(12, 0, WH),(13, 0, (200,200,180)),
            # Coin purse on belt
            (6,12, GD),(7,12, GD),(8,12, GD),
            (6,13, GD),(7,13, GD),(8,13, GD),
        ],
        "hair": (60, 30, 80),
    },
    {
        "id": "healer",
        "name": "Lyra\nCurandera",
        "emoji": "🌿",
        "primary":  (60, 160, 100),
        "accent":   (180, 240, 180),
        "pants":    (40,  90,  60),
        "accessories": [
            # Hood
            (3, 0, GN),(4, 0, GN),(5, 0, GN),(6, 0, GN),
            (7, 0, GN),(8, 0, GN),(9, 0, GN),(10, 0, GN),(11, 0, GN),
            (2, 1, GN),(12, 1, GN),
            (2, 2, GN),(12, 2, GN),
            (2, 5, GN),(12, 5, GN),
            # Herb pouch on side
            (2, 10, GN),(2, 11, GN),
            # Cross symbol on shirt
            (7, 9, WH),(7,10, WH),(7,11, WH),
            (6,10, WH),(8,10, WH),
        ],
        "hair": (200, 200, 200),
    },
    {
        "id": "mayor",
        "name": "Edmund\nAlcalde",
        "emoji": "👑",
        "primary":  (30,  60, 160),
        "accent":   (200, 170,  30),
        "pants":    (20,  40, 120),
        "accessories": [
            # Crown
            (5, 0, GD),(7, 0, GD),(9, 0, GD),
            (4, 1, GD),(6, 1, GD),(8, 1, GD),(10, 1, GD),(5, 1, GD),(11, 1, GD),
            (5, 0, RD),(9, 0, RD),
            # Ermine collar (white fur trim)
            (4, 8, WH),(5, 8, WH),(10, 8, WH),(11, 8, WH),
            # Sash across body
            (5, 9, GD),(9,10, GD),(6,11, GD),
            # Staff
            (13, 7, GD),(13, 8, GD),(13, 9, GD),(13,10, GD),(13,11, GD),(13,12, GD),(13,13, GD),
            (12, 7, GD),(14, 7, GD),
        ],
        "hair": (220, 200, 180),
    },
    {
        "id": "baker",
        "name": "Tilda\nPanadera",
        "emoji": "🍞",
        "primary":  (210, 160,  80),
        "accent":   (240, 220, 180),
        "pants":    (120,  80,  30),
        "accessories": [
            # Chef hat (tall white hat)
            (5, 0, WH),(6, 0, WH),(7, 0, WH),(8, 0, WH),(9, 0, WH),(10, 0, WH),
            (4, 1, WH),(11, 1, WH),
            (4, 2, WH),(11, 2, WH),
            # Apron
            (6, 9, WH),(7, 9, WH),(8, 9, WH),(9, 9, WH),
            (6,10, WH),(9,10, WH),
            (6,11, WH),(7,11, WH),(8,11, WH),(9,11, WH),
            # Bread loaf in hands
            (10,11, OR),(11,11, OR),(12,11, OR),
            (10,12, OR),(11,12, OR),(12,12, OR),
        ],
        "hair": (180, 130, 50),
    },
    {
        "id": "priest",
        "name": "Ansel\nSacerdote",
        "emoji": "✝️",
        "primary":  (40,  40,  60),
        "accent":   (220, 220, 240),
        "pants":    (30,  30,  50),
        "accessories": [
            # Tonsure (bald top)
            (5, 0, SK),(6, 0, SK),(7, 0, SK),(8, 0, SK),(9, 0, SK),(10, 0, SK),
            # Cowl hood sides
            (3, 1, (40,40,60)),(11, 1, (40,40,60)),
            # Cross on robe
            (7, 9, GD),(7,10, GD),(7,11, GD),
            (6,10, GD),(8,10, GD),
            # Book in hands
            (10, 9, IV),(11, 9, IV),(10,10, IV),(11,10, IV),
            (10,11, IV),(11,11, IV),
        ],
        "hair": (180, 160, 130),
    },
    {
        "id": "hunter",
        "name": "Finn\nCazador",
        "emoji": "🏹",
        "primary":  (90, 110,  50),
        "accent":   (160, 130,  60),
        "pants":    (60,  75,  35),
        "accessories": [
            # Ranger hood
            (4, 0, (70,90,40)),(5, 0, (70,90,40)),(6, 0, (70,90,40)),
            (7, 0, (70,90,40)),(8, 0, (70,90,40)),(9, 0, (70,90,40)),(10, 0, (70,90,40)),
            (3, 1, (70,90,40)),(11, 1, (70,90,40)),
            (3, 2, (70,90,40)),(11, 2, (70,90,40)),
            # Quiver on back (right side)
            (13, 8, BR),(13, 9, BR),(13,10, BR),(13,11, BR),
            (12, 8, (200,180,80)),(12, 9, (200,180,80)),  # arrow shafts
            # Bow in left hand
            (2, 8, BR),(2, 9, BR),(2,10, BR),(2,11, BR),(2,12, BR),
            (3, 7, BR),(3,13, BR),
        ],
        "hair": (100, 70, 30),
    },
]

# ─────────────────────────────────────────────
#  RENDER SINGLE AGENT SPRITE
# ─────────────────────────────────────────────
def render_agent(agent):
    SIZE = 16
    img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    pixels = img.load()

    P = agent["primary"]
    A = agent["accent"]
    hair = agent.get("hair", HR)
    pants = agent.get("pants", PN)

    grid = base_pixels(P, A)

    for row in range(SIZE):
        for col in range(SIZE):
            c = grid[row][col]
            if c is None:
                continue
            # Substitute hair and pants colors
            if c == HR:
                c = hair
            elif c == PN:
                c = pants
            pixels[col, row] = c + (255,)

    # Overlay accessories
    for (col, row, color) in agent["accessories"]:
        if 0 <= col < SIZE and 0 <= row < SIZE:
            if color is not None:
                pixels[col, row] = color + (255,)

    return img

# ─────────────────────────────────────────────
#  VILLAGE TILEMAP
# ─────────────────────────────────────────────

# Tile color palette
TILE_COLORS = {
    "VOID":        (10,  10,  10),
    "GRASS":       (60, 110,  50),
    "GRASS2":      (70, 125,  55),  # lighter grass variant
    "DIRT":        (130,  95,  55),
    "PATH":        (160, 130,  90),  # cobblestone path
    "STONE":       (120, 115, 110),  # stone floor
    "WALL":        (80,   75,  70),  # stone wall
    "WALL_DARK":   (55,   50,  45),
    "TREE":        (30,   80,  30),
    "TREE_TOP":    (20,   60,  20),
    "WATER":       (60,  120, 180),
    "WOOD_FLOOR":  (160, 110,  60),
    "TABLE":       (140,  90,  40),
    "COUNTER":     (120,  80,  35),
    "BED":         (80,  100, 160),
    "FORGE":       (80,   50,  20),
    "FIRE":        (220, 100,  20),
    "CROP":        (180, 180,  60),
    "CROP_DARK":   (140, 130,  40),
    "STALL":       (200, 150,  60),
    "WELL":        (100,  90, 140),
    "DOOR":        (160, 110,  40),
    "WINDOW":      (150, 200, 230),
    "ALTAR":       (220, 215, 180),
    "BOOKSHELF":   (100,  70,  40),
    "BARREL":      (110,  75,  35),
    "FENCE":       (110,  80,  45),
    "SIGN":        (180, 140,  70),
    "FLOWER":      (200,  80, 120),
    "POND":        (50,  100, 160),
}

COLS = 42
ROWS = 32

def make_village_map():
    # Initialize with grass
    T = [["GRASS" if (r + c) % 2 == 0 else "GRASS2" for c in range(COLS)] for r in range(ROWS)]

    def fill(r, c, rows, cols, tile):
        for rr in range(r, min(r+rows, ROWS)):
            for cc in range(c, min(c+cols, COLS)):
                T[rr][cc] = tile

    def set_(r, c, tile):
        if 0 <= r < ROWS and 0 <= c < COLS:
            T[r][c] = tile

    # Outer border wall
    fill(0, 0, 1, COLS, "WALL")
    fill(ROWS-1, 0, 1, COLS, "WALL")
    fill(0, 0, ROWS, 1, "WALL")
    fill(0, COLS-1, ROWS, 1, "WALL")

    # ── FOREST (left strip, rows 1-30, cols 1-5) ──────────────────────
    fill(1, 1, ROWS-2, 5, "TREE")
    # Some lighter tree tops scattered
    for r in range(1, ROWS-1, 3):
        for c in range(1, 6, 2):
            set_(r, c, "TREE_TOP")
    # Forest edge (right side of forest)
    for r in range(1, ROWS-1):
        set_(r, 5, "DIRT")

    # ── MAIN PATHS (cobblestone) ───────────────────────────────────────
    # Horizontal main road (rows 14-15, cols 6-41)
    fill(14, 6, 2, 35, "PATH")
    # Vertical main road (cols 18-19, rows 1-31)
    fill(1, 18, ROWS-2, 2, "PATH")
    # Diagonal connector (upper right area)
    fill(1, 28, 13, 2, "PATH")

    # ── PLAZA CENTRAL (rows 12-17, cols 14-23) ────────────────────────
    fill(12, 14, 6, 10, "STONE")
    # Well in center of plaza
    fill(14, 18, 2, 2, "WELL")
    # Flowers around well
    for (r,c) in [(13,17),(13,20),(16,17),(16,20),(13,18),(16,19)]:
        set_(r, c, "FLOWER")
    # Benches (tables) in plaza
    fill(12, 15, 1, 2, "TABLE")
    fill(12, 21, 1, 2, "TABLE")
    fill(17, 15, 1, 2, "TABLE")
    fill(17, 21, 1, 2, "TABLE")
    # Plaza borders (stone wall decorative)
    for c in range(14, 24):
        if T[12][c] == "STONE": set_(12, c, "STONE")

    # ── TAVERN (rows 1-11, cols 6-15) ─────────────────────────────────
    # Outer walls
    fill(1, 6, 12, 10, "WALL_DARK")
    # Interior floor
    fill(2, 7, 9, 8, "WOOD_FLOOR")
    # Doors
    set_(12, 10, "DOOR"); set_(12, 11, "DOOR")
    set_(6, 6, "DOOR")
    # Windows
    for c in [8, 12]: set_(1, c, "WINDOW")
    set_(5, 6, "WINDOW"); set_(9, 6, "WINDOW")
    # Bar counter
    fill(2, 8, 1, 5, "COUNTER")
    # Tables inside tavern
    fill(4, 8, 2, 2, "TABLE"); fill(4, 12, 2, 2, "TABLE")
    fill(7, 8, 2, 2, "TABLE"); fill(7, 12, 2, 2, "TABLE")
    # Barrels
    set_(2, 14, "BARREL"); set_(3, 14, "BARREL")
    # Sign
    set_(1, 10, "SIGN")

    # ── CHURCH (rows 1-11, cols 20-31) ────────────────────────────────
    fill(1, 20, 12, 12, "WALL_DARK")
    fill(2, 21, 9, 10, "STONE")
    # Nave / altar at top
    fill(2, 24, 3, 4, "ALTAR")
    set_(2, 25, "ALTAR"); set_(2, 26, "ALTAR")
    # Cross on altar
    set_(3, 25, "WINDOW"); set_(3, 26, "WINDOW")
    # Pews (bookshelves as benches)
    fill(5, 22, 1, 3, "BOOKSHELF"); fill(5, 27, 1, 3, "BOOKSHELF")
    fill(7, 22, 1, 3, "BOOKSHELF"); fill(7, 27, 1, 3, "BOOKSHELF")
    fill(9, 22, 1, 3, "BOOKSHELF"); fill(9, 27, 1, 3, "BOOKSHELF")
    # Doors
    set_(12, 25, "DOOR"); set_(12, 26, "DOOR")
    # Windows
    for c in [22, 29]: 
        set_(3, c, "WINDOW"); set_(7, c, "WINDOW")
    # Tower hint (darker corners)
    fill(1, 20, 3, 2, "WALL"); fill(1, 30, 3, 2, "WALL")

    # ── BLACKSMITH (rows 1-11, cols 33-41) ────────────────────────────
    fill(1, 33, 10, 8, "WALL_DARK")
    fill(2, 34, 7, 6, "STONE")
    # Forge (fire tile)
    fill(2, 35, 2, 3, "FORGE")
    set_(2, 36, "FIRE"); set_(3, 36, "FIRE")
    # Anvil (table)
    set_(5, 36, "TABLE")
    # Weapon rack
    fill(2, 40, 5, 1, "BOOKSHELF")
    # Door + window
    set_(10, 37, "DOOR")
    set_(5, 33, "WINDOW"); set_(5, 40, "WINDOW")
    # Coal/barrel area
    set_(2, 34, "BARREL"); set_(3, 34, "BARREL")

    # ── MARKET STALLS (rows 19-24, cols 9-30) ─────────────────────────
    fill(19, 9, 6, 22, "DIRT")
    # 4 stalls
    for i, c in enumerate([10, 15, 20, 25]):
        fill(19, c, 1, 4, "STALL")   # canopy top
        fill(20, c, 1, 4, "COUNTER") # counter
        fill(21, c, 2, 4, "WOOD_FLOOR") # stall floor
    # Path between stalls
    fill(23, 9, 1, 22, "PATH")

    # ── FARM / FIELDS (rows 19-30, cols 6-8 and 31-41) ────────────────
    # Left farm strip (near forest edge)
    fill(19, 6, 12, 3, "DIRT")
    for r in range(19, 31, 2):
        fill(r, 6, 1, 3, "CROP")
    for r in range(20, 31, 2):
        fill(r, 6, 1, 3, "CROP_DARK")
    # Right farm
    fill(19, 31, 12, 10, "DIRT")
    for r in range(19, 31, 2):
        fill(r, 32, 1, 8, "CROP")
    for r in range(20, 31, 2):
        fill(r, 32, 1, 8, "CROP_DARK")
    # Fence around farm
    for c in range(6, 9): set_(18, c, "FENCE")
    for r in range(19, 31): set_(r, 9, "FENCE")
    for c in range(31, 41): set_(18, c, "FENCE")
    for r in range(19, 31): set_(r, 31, "FENCE")

    # ── INN / POSADA (rows 16-24, cols 6-13) ──────────────────────────
    fill(16, 6, 9, 8, "WALL_DARK")
    fill(17, 7, 7, 6, "WOOD_FLOOR")
    # Beds
    fill(17, 8, 2, 2, "BED"); fill(17, 11, 2, 2, "BED")
    fill(20, 8, 2, 2, "BED"); fill(20, 11, 2, 2, "BED")
    # Door + windows
    set_(24, 10, "DOOR")
    set_(16, 8, "WINDOW"); set_(16, 12, "WINDOW")

    # ── TOWN HALL (rows 16-26, cols 33-41) ────────────────────────────
    fill(16, 33, 12, 8, "WALL_DARK")
    fill(17, 34, 10, 6, "STONE")
    # Big table for council
    fill(19, 35, 3, 4, "TABLE")
    # Throne / mayor seat
    fill(17, 36, 1, 2, "ALTAR")
    # Bookshelves (records)
    fill(17, 34, 4, 1, "BOOKSHELF")
    fill(17, 39, 4, 1, "BOOKSHELF")
    # Door + windows
    set_(27, 37, "DOOR")
    for c in [35, 38]: set_(16, c, "WINDOW")

    # ── GUARD POST (rows 27-30, cols 33-41) ───────────────────────────
    fill(27, 33, 4, 8, "WALL_DARK")
    fill(28, 34, 2, 6, "STONE")
    set_(29, 37, "DOOR")
    # Weapon rack
    fill(28, 39, 2, 1, "BOOKSHELF")

    # ── POND (rows 25-30, cols 14-20) ─────────────────────────────────
    fill(25, 14, 6, 7, "POND")
    # Pond border (dirt)
    for c in range(14, 21):
        set_(25, c, "WATER"); set_(30, c, "WATER")
    for r in range(25, 31):
        set_(r, 14, "WATER"); set_(r, 20, "WATER")
    fill(26, 15, 4, 5, "POND")

    return T

# ─────────────────────────────────────────────
#  RENDER TILEMAP TO PNG
# ─────────────────────────────────────────────
TILE_PX = 16  # pixels per tile in map preview

def render_map(T):
    rows = len(T)
    cols = len(T[0])
    img = Image.new("RGB", (cols * TILE_PX, rows * TILE_PX), (0, 0, 0))
    pixels = img.load()

    for r in range(rows):
        for c in range(cols):
            tile = T[r][c]
            color = TILE_COLORS.get(tile, (255, 0, 255))  # magenta = unknown tile
            for py in range(TILE_PX):
                for px in range(TILE_PX):
                    # Add slight pixel variation for texture feel
                    if (px == 0 or py == 0) and tile not in ("VOID",):
                        shade = tuple(max(0, v - 20) for v in color)
                        pixels[c * TILE_PX + px, r * TILE_PX + py] = shade
                    else:
                        pixels[c * TILE_PX + px, r * TILE_PX + py] = color

    return img

# ─────────────────────────────────────────────
#  MAIN
# ─────────────────────────────────────────────
def main():
    # 1. Generate individual agent sprites
    for agent in AGENTS:
        sprite = render_agent(agent)
        scaled = sprite.resize((16 * SCALE, 16 * SCALE), Image.NEAREST)
        path = os.path.join(OUT_SPRITES, f"agent-{agent['id']}.png")
        scaled.save(path)
        print(f"  ✅ {path}")

    # 2. Generate sprite sheet (all agents in a row with labels)
    LABEL_H = 28
    SPRITE_W = 16 * SCALE
    SPRITE_H = 16 * SCALE
    sheet_w = len(AGENTS) * (SPRITE_W + 4) + 4
    sheet_h = SPRITE_H + LABEL_H + 8

    sheet = Image.new("RGBA", (sheet_w, sheet_h), (18, 18, 28, 255))
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 9)
        font_small = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 7)
    except:
        font = ImageFont.load_default()
        font_small = font

    for i, agent in enumerate(AGENTS):
        sprite = render_agent(agent)
        scaled = sprite.resize((SPRITE_W, SPRITE_H), Image.NEAREST)
        x = 4 + i * (SPRITE_W + 4)
        y = 4
        sheet.paste(scaled, (x, y), scaled)

        # Draw name label
        name_line = agent["name"].split("\n")[1]
        draw.text((x + SPRITE_W // 2, y + SPRITE_H + 2), name_line,
                  fill=(200, 200, 200), font=font_small, anchor="mm")
        draw.text((x + SPRITE_W // 2, y + SPRITE_H + 12), agent["emoji"],
                  fill=(255, 255, 255), font=font, anchor="mm")

    sheet_path = os.path.join(OUT_SPRITES, "spritesheet.png")
    sheet.save(sheet_path)
    print(f"  ✅ {sheet_path}")

    # 3. Generate village map
    print("\nGenerando mapa del poblado...")
    T = make_village_map()
    map_img = render_map(T)

    # Add zone labels overlay
    draw_map = ImageDraw.Draw(map_img)
    zones = [
        ("BOSQUE",    3,   8,  (150, 220, 150)),
        ("TABERNA",   4,  40,  (220, 180, 100)),
        ("IGLESIA",   4,  96,  (230, 230, 210)),
        ("HERRERÍA",  4, 148,  (220, 140,  80)),
        ("PLAZA",    60,  72,  (200, 220, 200)),
        ("INN",      68,  38,  (180, 160, 200)),
        ("MERCADO",  76,  72,  (220, 200, 120)),
        ("GRANJA",   76,  24,  (180, 220, 120)),
        ("AYUNTAM.", 68, 148,  (160, 180, 220)),
        ("GUARDIA",  76, 148,  (180, 180, 220)),
        ("ESTANQUE", 80,  72,  (120, 180, 220)),
    ]
    try:
        lbl_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 8)
    except:
        lbl_font = ImageFont.load_default()

    for label, row, col, color in zones:
        x = col * TILE_PX + TILE_PX // 2
        y = row * TILE_PX + TILE_PX // 2
        draw_map.text((x, y), label, fill=color, font=lbl_font, anchor="mm",
                      stroke_width=1, stroke_fill=(0, 0, 0))

    map_path = os.path.join(OUT_TILESET, "village_map.png")
    map_img.save(map_path)
    print(f"  ✅ {map_path}")
    print(f"\n✨ Sprites: {OUT_SPRITES}")
    print(f"✨ Mapa:    {map_path}")
    print(f"   Dimensiones: {map_img.size[0]}×{map_img.size[1]}px ({COLS}×{ROWS} tiles)")

if __name__ == "__main__":
    main()
