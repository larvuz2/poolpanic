# The people pass: what is known of each character (tools/art/people/README.md). `file` is under dist/assets; `ref` the flat colours of its ORIGINAL
# texture by what they are made of (sRGB), which is what the region mask is told by; `about` is what the concept is asked for.
BASE = "eabe58b"  # the commit whose characters the pipeline starts from (never its own output)

def coach(look, **of):
    of.setdefault("face_skin", 0.045)
    of.setdefault("whistle", (205, 212, 222))
    return dict(file=f"coach-{look}.glb", tris=16000, tex=2048, hand_size=1.12, **of)


PEOPLE = {
    "coach": dict(
        # (his old mesh was whole but uneven, with stray weights below the knee: a bent leg broke into shards)
        remesh=True, even=2e-3, joints=0.1, wrist=(0.09, 60), sole=0.0, no_green=True,
        cuff=0.325, hem=0.645, under_hem=((0.612, 0.652), (128, 33, 30)), cord={'ty': 1.05, 'left': [(188, 148), (215, 230), (245, 285), (286, 314)], 'right': [(402, 148), (378, 225), (345, 285), (302, 314)], 'box': (248, 300, 332, 468)},
        whistle=(205, 212, 222), file="coach-panic.glb", tris=16000, tex=2048, skin=(214, 142, 78), stubble=True, face_skin=0.085, hand_size=1.12,
        ref=dict(skin=[(206, 140, 56)], cloth=[(186, 10, 10), (240, 238, 236), (200, 200, 200)], hair=[(46, 30, 14)], rubber=[]),
        about="a friendly middle-aged swimming coach with a red baseball cap, big round white eyes, thick black eyebrows and a big brown moustache "
        "and NO mouth at all, white polo shirt with red collar and red sleeve cuffs, a whistle on a black cord, red shorts with white side stripes, "
        "white socks and white trainers, bare arms and legs.",
    ),
    "boy": dict(
        file="swimmer-boy.glb", tris=16000, tex=1024, skin=(244, 160, 108),
        ref=dict(skin=[(252, 173, 106)], cloth=[(10, 30, 65), (30, 90, 180)], hair=[(50, 28, 14)], rubber=[(15, 90, 195), (30, 28, 28)]),
        # (the concept drew a smile the boy has not got: painted out of the front view, x0 y0 x1 y1 in the 2048 sheet)
        erase=[(478, 343, 545, 374)],
        about="a slim boy swimmer with a blue rubber swim cap, round black-rimmed goggles, thick brown eyebrows, navy swim shorts with two light "
        "blue stripes, bare chest and feet.",
    ),
    "woman": dict(
        file="swimmer-woman.glb", tris=16000, tex=1024, skin=(244, 160, 108),
        ref=dict(skin=[(252, 173, 106)], cloth=[(15, 30, 50), (240, 140, 170)], hair=[(75, 40, 20)], rubber=[(250, 20, 115), (60, 20, 80)]),
        about="a slim woman swimmer with a hot pink rubber swim cap, round goggles with pink lenses, thick brown eyebrows, a black one-piece "
        "swimsuit with pink and white side stripes, bare feet.",
    ),
    "karen": dict(
        crisp=True, own_paint=True,
        file="models/karen.glb", tris=18000, tex=1024, skin=(208, 136, 76), hand_size=1.08,
        ref=dict(skin=[(206, 140, 56)], cloth=[(235, 80, 120), (245, 240, 235), (150, 110, 70)], hair=[(170, 115, 50), (120, 75, 30)], rubber=[(110, 20, 10), (50, 25, 15)]),
        about="a grumpy middle-aged woman with a blonde asymmetric bob with highlights, red sunglasses pushed up on her head, gold hoop earrings, "
        "angry dark eyebrows, a pink tank top, white shorts, white flip-flops and a brown checkered designer handbag on her shoulder.",
    ),
    "brooks": coach(
        "brooks", cuff=0.345, hem=0.385, cord={'trim': {'polys': [], 'dots': [(262, 208, 9), (304, 245, 9)], 'wide': 24, 'all': True, 'clear': [[(222, 175), (380, 175), (370, 260), (335, 320), (270, 320), (232, 250)]], 'colour': (230, 230, 230), 'shirt': (30, 35, 70)}, 'ty': 0.86, 'left': [(205, 178), (232, 240), (262, 295), (294, 330)], 'right': [(397, 182), (372, 245), (338, 295), (306, 330)], 'box': (266, 320, 334, 464)}, skin=(232, 164, 108), stubble=True, face_skin=0.033,
        ref=dict(skin=[(233, 173, 116)], cloth=[(10, 23, 66), (232, 231, 231)], hair=[(75, 72, 78), (130, 126, 128)], rubber=[]),
        about="the senior swimming coach: short and round, navy blue baseball cap, white hair, a thick grey moustache, big round white eyes and NO "
        "mouth, navy polo shirt with white trim, a silver whistle on a black cord, navy shorts with white piping, white socks and trainers.",
    ),
    "rivers": coach(
        "rivers", cuff=0.28, hem=0.575, cord={'ty': 0.98, 'left': [(220, 230), (245, 285), (275, 345), (297, 388)], 'right': [(379, 230), (352, 290), (325, 345), (303, 388)], 'box': (272, 385, 324, 502)}, skin=(180, 114, 62), brim=((251, 212, 47), (17, 128, 137)),
        ref=dict(skin=[(166, 98, 39), (178, 104, 40)], cloth=[(251, 212, 47), (17, 128, 137), (230, 230, 230)], hair=[(31, 10, 8), (60, 32, 16)], rubber=[(136, 136, 132)]),
        about="a young woman swimming coach: yellow baseball cap, a dark brown ponytail, big round white eyes and NO mouth, yellow polo shirt with "
        "teal collar and cuffs, a silver whistle on a black cord, teal shorts with white piping, white socks and trainers.",
    ),
    "storm": coach(
        "storm", cuff=0.45, hem=0.585, cord={'trim': {'polys': [[(95, 30), (135, 10), (200, 120), (255, 170), (300, 190), (345, 165), (415, 60), (460, 10), (500, 40), (488, 150), (450, 140), (408, 150), (395, 170), (355, 170), (325, 200), (320, 262), (278, 262), (272, 200), (245, 165), (192, 165), (190, 140), (145, 150), (115, 145)]], 'colour': (170, 220, 50), 'shirt': (30, 30, 30)}, 'ty': 1.16, 'left': [(188, 140), (225, 230), (260, 290), (294, 320)], 'right': [(425, 137), (390, 220), (345, 290), (308, 320)], 'box': (266, 308, 336, 476)}, skin=(214, 146, 90), tattoos=True,
        ref=dict(skin=[(221, 154, 89), (205, 161, 119)], cloth=[(23, 23, 21), (228, 228, 228), (177, 226, 62)], hair=[(116, 89, 59), (80, 62, 40)], rubber=[(136, 136, 132)]),
        about="a tough swimming coach: brown buzz cut, colourful sailor tattoo sleeves on both arms (keep every tattoo exactly as it is, sharp and "
        "colourful), big round white eyes, NO mouth and no moustache, black polo shirt with lime collar and cuffs, a silver whistle, black shorts "
        "with lime stripes, white socks and trainers.",
    ),
    "fontaine": coach(
        "fontaine", cuff=0.33, hem=0.59, cord={'ty': 1.0, 'left': [(220, 188), (245, 250), (262, 300), (294, 320)], 'right': [(380, 192), (355, 250), (328, 300), (304, 320)], 'box': (266, 312, 332, 452)}, skin=(156, 98, 56),
        ref=dict(skin=[(147, 87, 35), (132, 89, 59)], cloth=[(97, 42, 156), (232, 232, 232), (154, 231, 195), (220, 175, 70)], hair=[(8, 8, 8)], rubber=[(136, 136, 132)]),
        about="a woman swimming coach with a big round black afro and no cap, gold hoop earrings, big round white eyes and NO mouth, purple polo "
        "shirt with mint green collar and cuffs, a silver whistle on a black cord, white shorts with purple stripes, white socks and trainers.",
    ),
    "marsh": coach(
        "marsh", heal=[(-0.094, 1.193, 0.035), (0.09, 1.195, 0.035), (-0.122, 1.2, 0.03), (0.01, 1.135, 0.055)], cuff=0.46, hem=0.455, cord={'trim': {'polys': [[(52, 106), (73, 22), (111, 8), (300, -13), (468, 2), (508, 36), (525, 106), (497, 134), (443, 130), (401, 136), (357, 153), (350, 215), (262, 215), (254, 156), (226, 145), (140, 130), (80, 136)]], 'neck': [(156, 47), (199, -22), (199, -173), (401, -173), (401, -22), (418, 41), (292, 151)], 'all': True, 'wide': 16, 'colour': (240, 120, 30), 'shirt': (30, 80, 45)}, 'ty': 1.04, 'left': [(155, 112), (215, 210), (250, 255), (290, 285)], 'right': [(428, 118), (385, 205), (340, 260), (300, 285)], 'box': (262, 276, 326, 424)}, skin=(222, 144, 80), sole=0.003, whistle=(218, 170, 80),
        ref=dict(skin=[(225, 151, 73)], cloth=[(22, 67, 42), (228, 228, 228), (246, 114, 24), (15, 21, 50)], hair=[(76, 62, 54)], rubber=[(136, 136, 132)]),
        about="a grumpy round swimming coach: bald on top with a ring of curly brown hair, big belly, big round white eyes and NO mouth, dark green "
        "polo shirt with orange collar and cuffs, a silver whistle on a black cord, navy shorts with orange stripes, white socks and trainers.",
    ),
    "tallman": dict(
        crisp=True,
        eyes=1.563,
        file="swimmer-tall-man.glb", tris=16000, tex=1024, skin=(224, 140, 82),
        ref=dict(skin=[(234, 138, 52)], cloth=[(22, 22, 24), (27, 60, 120)], hair=[(53, 24, 6)], rubber=[(22, 22, 30), (27, 81, 151)]),
        about="a tall athletic man swimmer with a black rubber swim cap, round blue-framed goggles, thick brown eyebrows, black swim shorts, bare chest and feet.",
    ),
    "tallwoman": dict(
        crisp=True,
        eyes=1.59,
        file="swimmer-tall-woman.glb", tris=16000, tex=1024, skin=(244, 166, 112),
        ref=dict(skin=[(252, 189, 119)], cloth=[(107, 57, 159), (110, 61, 126)], hair=[(81, 45, 10), (44, 35, 47)], rubber=[(107, 57, 159), (173, 144, 184)]),
        about="a tall woman swimmer with a purple rubber swim cap, round goggles, a brown plait, a purple one-piece swimsuit, bare feet.",
    ),
    "heavyman": dict(
        crisp=True,
        eyes=1.31,
        file="swimmer-heavy-man.glb", tris=16000, tex=1024, skin=(214, 128, 74),
        ref=dict(skin=[(219, 127, 56)], cloth=[(9, 110, 64), (240, 236, 226)], hair=[(65, 32, 11)], rubber=[(9, 110, 64), (16, 13, 8)]),
        about="a short stocky man swimmer with a green rubber swim cap, round dark-framed goggles, thick brown eyebrows, green swim shorts with a white drawstring, bare chest and feet.",
    ),
    "kid": dict(
        file="fish-kid.glb", tris=16000, tex=1024, skin=(244, 168, 112), hand_size=1.1,
        ref=dict(skin=[(248, 160, 86)], cloth=[(12, 104, 190), (52, 165, 222), (248, 96, 12), (240, 240, 236)], hair=[(69, 27, 8)], rubber=[(250, 224, 86), (12, 104, 190)]),
        about="a small boy with spiky dark brown hair, blue-framed swimming goggles with a yellow strap, orange armbands, blue swim shorts with a light wave pattern and white drawstring, bare chest and feet.",
    ),
    "carl": dict(
        crisp=True,
        eyes=1.44,
        file="carl.glb", tris=16000, tex=1024, skin=(224, 152, 96), hand_size=1.1,
        ref=dict(skin=[(229, 161, 92)], cloth=[(179, 9, 8), (246, 242, 236)], hair=[(36, 18, 7)], rubber=[]),
        about="a very round cheerful man with messy dark brown hair, worried thick eyebrows, big white eyes, red swim shorts with a white drawstring, bare chest, belly and feet. No mouth if the input has none.",
    ),
    "marco": dict(
        crisp=True,
        eyes=1.595,
        file="models/marco.glb", tris=16000, tex=1024, skin=(236, 150, 90),
        ref=dict(skin=[(248, 158, 71)], cloth=[(13, 72, 166), (232, 236, 244)], hair=[(78, 41, 23)], rubber=[(13, 72, 166), (19, 11, 17), (131, 149, 187)]),
        about="a tall lean champion swimmer with a blue rubber swim cap, blue-framed goggles, stern thick eyebrows, small blue swim briefs with white stripes, a black wrist watch, bare chest and feet.",
    ),
    "leopard": dict(
        crisp=True,
        file="leopard-man.glb", tris=16000, tex=1024, skin=(222, 148, 90), hand_size=1.1, pattern=(0.34, 0.7), bare=0.72,
        ref=dict(skin=[(228, 150, 82)], cloth=[(184, 132, 79), (46, 34, 30)], hair=[(20, 8, 5), (54, 27, 8)], rubber=[]),
        about="a very round bald man with dark hair at the sides, a thick dark moustache, big white eyes, leopard-print swim briefs, bare chest, belly and feet.",
    ),
    "granny": dict(
        crisp=True,
        white_hair=True,
        file="seniors/senior-granny.glb", tris=16000, tex=1024, skin=(242, 170, 124), eyes=1.302, prints=True,
        ref=dict(skin=[(249, 179, 126)], cloth=[(27, 168, 167), (248, 117, 167), (243, 237, 236), (250, 190, 40)], hair=[(229, 225, 222), (157, 146, 151)], rubber=[(120, 50, 140)]),
        about="an elderly lady swimmer with white curls, a pink spotted rubber swim cap, round purple glasses, a teal swimdress with white daisies, bare legs and feet.",
    ),
    "grandpa": dict(
        crisp=True,
        white_hair=True,
        file="seniors/senior-grandpa.glb", tris=16000, tex=1024, skin=(218, 136, 68), eyes=1.411, prints=True,
        ref=dict(skin=[(221, 132, 51)], cloth=[(12, 30, 76), (236, 234, 234)], hair=[(236, 234, 234), (177, 176, 181)], rubber=[(44, 13, 12)]),
        about="a bald elderly man with white side hair, a big white moustache, round dark glasses, navy and white striped swim shorts, bare chest and feet.",
    ),
    "tallgran": dict(
        crisp=True,
        white_hair=True,
        file="seniors/senior-tallgran.glb", tris=16000, tex=1024, skin=(166, 96, 46), eyes=1.394, prints=True,
        ref=dict(skin=[(167, 91, 32)], cloth=[(234, 14, 22), (249, 49, 64), (237, 235, 235)], hair=[(222, 221, 221), (156, 128, 104)], rubber=[(234, 14, 22)]),
        about="a tall elderly lady with a white hair bun, red cat-eye glasses, pearl earrings, a red one-piece swimsuit with a white belt, bare legs and feet.",
    ),
    "stout": dict(
        crisp=True,
        eye_band=0.08,
        white_hair=True,
        file="seniors/senior-stout.glb", tris=16000, tex=1024, skin=(236, 160, 100), eyes=1.361, prints=True,
        ref=dict(skin=[(242, 161, 91)], cloth=[(181, 15, 18), (240, 232, 224), (247, 211, 9)], hair=[(240, 232, 224), (224, 214, 200)], rubber=[(17, 49, 86), (247, 211, 9)]),
        about="a stout elderly man with a big white beard, a yellow rubber swim cap, round blue goggles, a red and white striped old-fashioned swimsuit, bare arms, legs and feet.",
    ),
    "valentina": dict(
        crisp=True,
        file="models/valentina.glb", tris=16000, tex=1024, skin=(238, 158, 96), eyes=1.5, prints=True,
        ref=dict(skin=[(242, 164, 85)], cloth=[(244, 25, 130), (84, 23, 142), (207, 26, 109)], hair=[(66, 28, 9)], rubber=[(246, 244, 240), (23, 19, 19)]),
        about="an energetic aqua aerobics instructor with big dark brown curls, a pink headband, a headset microphone, a pink and purple leotard with a pink belt, purple leggings, pink wristbands, bare feet.",
    ),
    "dj": dict(
        crisp=True,
        file="models/dj.glb", tris=16000, tex=1024, skin=(240, 162, 104), prints=True,
        ref=dict(skin=[(251, 163, 96)], cloth=[(27, 110, 119), (19, 78, 88), (246, 246, 246), (228, 207, 183), (231, 112, 108)], hair=[(30, 16, 12)], rubber=[(16, 17, 18), (210, 160, 60)]),
        about="a young DJ with a dark quiff and a short beard, black sunglasses, headphones round the neck, an open teal tropical shirt over a white t-shirt, a gold chain, beige trousers, white trainers.",
    ),
    "bartender": dict(
        crisp=True,
        file="models/bartender.glb", tris=16000, tex=1024, skin=(232, 162, 108), prints=True,
        ref=dict(skin=[(237, 168, 105)], cloth=[(26, 26, 26), (37, 36, 36), (251, 245, 246)], hair=[(35, 20, 10)], rubber=[(246, 244, 240), (18, 18, 19)]),
        about="a dapper bartender with slicked dark hair and a curled moustache, white shirt with rolled sleeves, black waistcoat, black bow tie, long dark apron, black shoes.",
    ),
    "judge": dict(
        crisp=True,
        file="models/official-judge.glb", tris=16000, tex=1024, skin=(222, 152, 94), prints=True,
        ref=dict(skin=[(225, 152, 90)], cloth=[(14, 28, 69), (224, 223, 223), (239, 238, 239)], hair=[(93, 91, 91), (68, 54, 57)], rubber=[(246, 244, 240), (27, 26, 46), (190, 30, 30)]),
        about="a stern old lady swimming official with a grey bun, half-moon glasses, a white polo with navy collar and an OFFICIAL badge, a stopwatch on a red cord, navy trousers, white shoes.",
    ),
    "starter": dict(
        crisp=True,
        file="models/official-starter.glb", tris=16000, tex=1024, skin=(226, 154, 94), prints=True, whistle=(205, 212, 222),
        ref=dict(skin=[(229, 157, 93)], cloth=[(12, 28, 61), (232, 232, 233)], hair=[(97, 89, 87), (136, 127, 122)], rubber=[(246, 244, 240), (23, 23, 27), (15, 14, 17)]),
        about="a grumpy stout swimming official with a navy cap with a white S, bushy grey eyebrows and moustache, a white polo with navy collar and an OFFICIAL badge, a whistle on a black cord, navy trousers, black shoes.",
    ),
}

# Their arms or legs are straight and lost every ring at the elbow or the knee: cut evenly there (mesh.py).
for name in ("boy", "woman", "tallwoman", "leopard", "karen", "carl", "marco", "granny"):
    PEOPLE[name].setdefault("even", 2e-3)
PEOPLE["boy"]["keep"] = True  # (his goggles came out dark from a new projection: the committed paint, point for point)
PEOPLE["marco"]["joints"] = 0.085
