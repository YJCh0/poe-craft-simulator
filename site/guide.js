// ===== Beginner currency guide: what each currency does, when to use it, a tip =====
// Entry: [short role (button line), when to use, tip] — each as [en, ko]
(function (root) {
'use strict';
const D = {
  // ---------- PoE1 basic ----------
  trans: [['Normal → magic with 1–2 random mods', '일반 → 마법, 무작위 속성 1~2개'], ['First step of magic crafting on a good base.', '좋은 베이스로 마법 아이템 제작을 시작할 때.'], ['Dirt cheap — use it freely.', '아주 싸니 아끼지 말고 쓰세요.']],
  alt: [['Rerolls a magic item\'s mods', '마법 아이템의 속성을 다시 굴림'], ['Spam until a magic item hits the one mod you want ("alt spam").', '원하는 속성 하나가 나올 때까지 반복("알트 스팸").'], ['Pair with Augmentation when only one slot is filled, then Regal.', '한 칸만 차면 확장의 오브로 채우고, 좋으면 제왕의 오브로 넘어가요.']],
  aug: [['Adds 1 mod to a magic item with a free slot', '빈 자리가 있는 마법 아이템에 속성 1개 추가'], ['After an Alteration gives you only one mod.', '변화의 오브로 속성이 1개만 붙었을 때.'], ['Magic items hold max 1 prefix + 1 suffix.', '마법 아이템은 접두 1 + 접미 1이 최대예요.']],
  regal: [['Magic → rare, keeps mods and adds 1', '마법 → 희귀, 기존 속성 유지 + 1개 추가'], ['When your magic item has two good mods.', '마법 아이템에 좋은 속성 2개가 붙었을 때.'], ['The added mod is random; you can undo with Annulment (risky).', '추가 속성은 무작위. 소멸의 오브로 지울 순 있지만 운이에요.']],
  alch: [['Normal → rare with 4–6 random mods', '일반 → 희귀, 무작위 속성 4~6개'], ['Quick rare for leveling, or to start chaos spam.', '레벨링용 빠른 희귀, 또는 카오스 스팸 시작용.'], ['Scour + Alchemy is a cheap way to reroll a rare.', '정제 + 연금술은 싼 희귀 재굴림 방법이에요.']],
  chaos: [['Rerolls all mods of a rare', '희귀 아이템 속성 전부 다시 굴림'], ['Spamming for a decent rare, or when an item is ruined.', '그럭저럭 쓸 만한 희귀가 나올 때까지 반복할 때.'], ['Low odds for specific mods — essences/fossils target better.', '특정 속성을 노리기엔 확률이 낮아요. 정수·화석이 더 정확해요.']],
  exalt: [['Adds 1 random mod to a rare with a free slot', '빈 자리가 있는 희귀 아이템에 속성 1개 추가'], ['Filling the last open slots ("slamming").', '마지막 빈 자리를 채울 때("슬램").'], ['Block the side you don\'t want with a bench meta-craft first.', '원치 않는 쪽은 제작대 메타 제작으로 먼저 막아두세요.']],
  annul: [['Removes 1 random mod', '무작위 속성 1개 제거'], ['Removing a bad mod when only a few mods are on the item.', '나쁜 속성이 있고 속성 수가 적을 때.'], ['Fewer mods = better odds of hitting the bad one.', '속성이 적을수록 나쁜 걸 지울 확률이 높아요.']],
  scour: [['Removes all mods (item becomes normal)', '모든 속성 제거 (일반 아이템이 됨)'], ['Starting over on a base you like.', '마음에 드는 베이스로 처음부터 다시 할 때.'], ['Meta-crafts like "Prefixes cannot be changed" protect a side.', "'접두사 변경 불가' 같은 메타 제작이 한쪽을 지켜줘요."]],
  divine: [['Rerolls the numbers of all mods', '모든 속성의 수치를 다시 굴림'], ['The mods are right but the rolls are low.', '속성은 맞는데 수치가 낮을 때.'], ['Expensive; it never changes which mods you have.', '비싸고, 어떤 속성인지는 절대 바꾸지 않아요.']],
  blessed: [['Rerolls the numbers of implicit mods', '고유 속성(implicit)의 수치를 다시 굴림'], ['Polishing an implicit roll.', '고유 속성 수치를 다듬을 때.'], ['Does not touch explicit mods.', '일반 속성은 건드리지 않아요.']],
  fracture: [['Locks 1 random mod permanently (rare with 4+ mods)', '속성 1개를 영구 고정 (희귀, 속성 4개 이상)'], ['When a valuable mod is on the item and you want to keep crafting.', '귀한 속성을 지키면서 계속 제작하고 싶을 때.'], ['It picks randomly — fewer mods means better odds.', '무작위로 고르니 속성이 적을수록 원하는 게 고정될 확률이 높아요.']],
  mist: [['Rare ring/amulet → two mirrored copies, mods ×1.5–2.1, each + on one and − on the other', '희귀 반지·목걸이 → 미러 복사본 2개, 모드 ×1.5~2.1, 각 모드가 한쪽은 +, 한쪽은 −'], ['Last step on a finished ring or amulet; you keep both copies.', '완성된 반지·목걸이의 마지막 단계. 두 복사본을 모두 가집니다.'], ['Mirrored items can\'t be crafted further. Not on influenced or veiled items.', '미러 아이템은 더는 제작할 수 없어요. 영향력·베일 아이템엔 사용 불가.']],
  vaal: [['Corrupts: no change / implicit / sockets / full reroll', '타락: 무변화 / 고유 속성 / 소켓 / 전체 재굴림'], ['Only as a final gamble on a finished item.', '완성된 아이템의 마지막 도박으로만.'], ['Corrupted items can\'t be crafted further.', '타락하면 더는 제작할 수 없어요.']],
  f_aug: [['Augment favouring higher-level mods', '높은 레벨 속성이 잘 나오는 확장'], ['Like Augmentation but aiming for top tiers.', '확장과 같지만 상위 티어를 노릴 때.'], ['Bias strength is estimated in this tool.', '이 도구에서 우대 정도는 추정치예요.']],
  f_regal: [['Regal favouring higher-level mods', '높은 레벨 속성이 잘 나오는 제왕'], ['Upgrading a good magic item, hoping for a high tier.', '좋은 마법 아이템을 희귀로, 높은 티어를 노릴 때.'], ['Bias strength is estimated in this tool.', '이 도구에서 우대 정도는 추정치예요.']],
  f_exalt: [['Exalt favouring higher-level mods', '높은 레벨 속성이 잘 나오는 엑잘티드'], ['Final slam where tier matters.', '티어가 중요한 마지막 슬램.'], ['Bias strength is estimated in this tool.', '이 도구에서 우대 정도는 추정치예요.']],
  vchaos: [['Rerolls a rare including 1 hidden veiled mod', '희귀 재굴림 + 숨겨진 베일 속성 1개'], ['Hunting a specific veiled (Jun) mod.', '특정 베일(잔) 속성을 노릴 때.'], ['Reveal by tapping the veiled line: pick 1 of 3.', '베일 줄을 눌러 3개 중 1개를 골라 공개해요.']],
  vexalt: [['Removes 1 mod, adds a hidden veiled mod', '속성 1개 제거 + 숨겨진 베일 속성 추가'], ['Adding a veiled mod to an already good rare.', '이미 좋은 희귀에 베일 속성을 더할 때.'], ['It removes a random mod first — protect with meta-crafts.', '먼저 무작위 속성을 지우니 메타 제작으로 보호하세요.']],
  conflict: [['Raises one eldritch implicit, lowers another', '엘드리치 고유 속성 하나 올리고 하나 내림'], ['Pushing an Exarch/Eater implicit toward Perfect.', '엑자크/포식자 고유 속성을 완벽 등급으로 올릴 때.'], ['A Lesser implicit that gets lowered disappears.', '하급 속성이 내려가면 사라져요.']],
  eld_chaos: [['Rerolls prefixes (Exarch dominant) or suffixes (Eater dominant)', '접두사(엑자크 우세) 또는 접미사(포식자 우세) 재굴림'], ['Keeping one side while rerolling the other.', '한쪽은 지키고 다른 쪽만 다시 굴릴 때.'], ['Make one implicit higher tier than the other first.', '먼저 한쪽 고유 속성을 더 높은 등급으로 만드세요.']],
  eld_exalt: [['Adds a prefix (Exarch) or suffix (Eater)', '접두사(엑자크) 또는 접미사(포식자) 추가'], ['A controlled slam on one side.', '한쪽만 노리는 슬램.'], ['Needs a dominant eldritch implicit.', '우세한 엘드리치 고유 속성이 필요해요.']],
  eld_annul: [['Removes a prefix (Exarch) or suffix (Eater)', '접두사(엑자크) 또는 접미사(포식자) 제거'], ['Removing a bad mod from one side only.', '한쪽의 나쁜 속성만 지울 때.'], ['Needs a dominant eldritch implicit.', '우세한 엘드리치 고유 속성이 필요해요.']],
  inf: [['Adds that influence + 1 influenced mod to a rare', '희귀 아이템에 해당 영향력 + 영향력 속성 1개 추가'], ['Getting influence-only mods on a non-influenced rare.', '영향력 없는 희귀에 영향력 전용 속성을 붙일 때.'], ['Item must have no influence yet.', '아직 영향력이 없는 아이템이어야 해요.']],
  awaken: [['Merges two influences; keeps 1 influenced mod from each', '두 영향력 합치기, 각각 영향력 속성 1개 유지'], ['Making double-influenced items.', '이중 영향력 아이템을 만들 때.'], ['Save the sacrificed item as stash item B first.', '희생할 아이템을 먼저 보관함 B에 저장하세요.']],
  recomb: [['Merges two items; random mods survive', '두 아이템 합치기, 속성 일부가 무작위로 살아남음'], ['Combining mods from two bases.', '두 베이스의 속성을 합칠 때.'], ['Fewer, better mods on the inputs = better odds.', '입력 아이템의 속성이 적고 좋을수록 유리해요.']],
  bench_rm: [['Removes crafted (bench) mods', '제작대 속성 제거'], ['Freeing the crafted slot or removing a meta-craft.', '제작 슬롯을 비우거나 메타 제작을 지울 때.'], ['Only removes crafted mods.', '제작 속성만 지워요.']],
  imprint: [['Saves a copy of a magic item', '마법 아이템 상태를 저장'], ['Before a risky Regal or Augment.', '위험한 제왕·확장 전에.'], ['Restore brings back the saved state.', '복원하면 저장된 상태로 돌아가요.']],
  imprint_restore: [['Restores the saved imprint', '저장된 각인으로 복원'], ['When the risky step failed.', '위험한 단계가 실패했을 때.'], ['Same base only.', '같은 베이스에만.']],
  beast_lock: [["Applies Hinekora's Lock to a magic item", '마법 아이템에 히네코라의 자물쇠 부여'], ['To preview the next currency before committing.', '다음 화폐 결과를 미리 보고 싶을 때.'], ['Any change to the item removes the foresight.', '아이템이 바뀌면 예견이 사라져요.']],
  beast_lynx: [['Adds a suffix, removes a random prefix', '접미사 추가 + 무작위 접두사 제거'], ['Swapping a weak prefix for a suffix.', '약한 접두사를 접미사로 바꾸고 싶을 때.'], ['Needs a free suffix; "Prefixes cannot be changed" protects them.', "빈 접미사 필요. '접두사 변경 불가'로 접두사를 지킬 수 있어요."]],
  beast_wolf: [['Adds a prefix, removes a random suffix', '접두사 추가 + 무작위 접미사 제거'], ['Swapping a weak suffix for a prefix.', '약한 접미사를 접두사로 바꾸고 싶을 때.'], ['Needs a free prefix; "Suffixes cannot be changed" protects them.', "빈 접두사 필요. '접미사 변경 불가'로 접미사를 지킬 수 있어요."]],
  beast_meta: [['Adds a random crafted meta-mod', '무작위 메타 제작 속성 추가'], ['A cheap way to get a meta-craft you can\'t bench yet.', '아직 제작대에서 못 만드는 메타 속성을 싸게 얻을 때.'], ['Which meta-mod you get is random.', '어떤 메타 속성이 나올지는 무작위예요.']],
  beast_infl: [['Adds a mod of the item\'s influence', '아이템의 영향력 속성 1개 추가'], ['Slamming influence mods onto an influenced rare.', '영향력 희귀 아이템에 영향력 속성을 더할 때.'], ['Needs the matching influence and a free slot.', '같은 영향력과 빈 자리가 필요해요.']],
  beast_aspect: [['Adds an Aspect skill as a crafted suffix', '위상 스킬을 제작 접미사로 추가'], ['Cheap aura for your build (Cat is the popular one).', '빌드용 싼 오라 (고양이 위상이 인기).'], ['Uses a suffix and the crafted-mod slot.', '접미사 자리와 제작 슬롯을 차지해요.']],
  eld_ember: [['Adds a Searing Exarch implicit (armour pieces)', '엑자크 고유 속성 추가 (갑옷 부위)'], ['Adding strong implicits to helmet/body/gloves/boots.', '투구·갑옷·장갑·장화에 강한 고유 속성을 붙일 때.'], ['Higher tier than the Eater implicit = Exarch dominant (prefixes).', '포식자보다 등급이 높으면 엑자크 우세(접두사).']],
  eld_ichor: [['Adds an Eater of Worlds implicit (armour pieces)', '포식자 고유 속성 추가 (갑옷 부위)'], ['Adding strong implicits to helmet/body/gloves/boots.', '투구·갑옷·장갑·장화에 강한 고유 속성을 붙일 때.'], ['Higher tier than the Exarch implicit = Eater dominant (suffixes).', '엑자크보다 등급이 높으면 포식자 우세(접미사).']],
  ess1: [['Makes a rare with one guaranteed mod (also rerolls rares)', '보장 속성 1개가 붙은 희귀를 만듦 (희귀도 재굴림)'], ['Spam until the other mods are good — the key mod is always there.', '핵심 속성은 항상 붙으니 나머지가 좋을 때까지 반복.'], ['Higher tiers (Shrieking, Deafening) give higher-tier mods.', '등급이 높을수록(Shrieking, Deafening) 높은 티어가 붙어요.']],
  fossil: [['Reroll a rare with weights pushed toward/away from tags', '태그 가중치를 바꿔 희귀 재굴림'], ['Targeting a mod type (e.g. Pristine = more life).', '특정 속성 유형을 노릴 때 (예: Pristine = 생명력 증가).'], ['Combine up to 4 in a resonator; "No X" fossils remove bad mods.', "공명기에 최대 4개 조합. 'X 없음' 화석으로 나쁜 속성을 막아요."]],
  harvest: [['Reforge a rare guaranteeing a mod of that type', '해당 유형 속성 1개를 보장하며 희귀 재련'], ['Like chaos spam but always hits the tag you pick.', '카오스 스팸과 같지만 고른 태그는 항상 붙어요.'], ['Paid with Crystallised Lifeforce (see prices).', '생기 결정으로 비용을 냅니다 (시세표 참고).']],
  // ---------- PoE2 basic ----------
  p2_trans: [['Normal → magic with 1 random mod', '일반 → 마법, 무작위 속성 1개'], ['First step on a new base.', '새 베이스의 첫 단계.'], ['Greater/Perfect versions only roll higher-level mods.', '상급/완벽 버전은 높은 레벨 속성만 나와요.']],
  p2_aug: [['Adds 1 mod to a magic item', '마법 아이템에 속성 1개 추가'], ['Filling the second magic slot.', '마법 아이템 두 번째 칸을 채울 때.'], ['Greater/Perfect versions only roll higher-level mods; if the magic item is bad, start a fresh base.', '상급/완벽 버전은 높은 레벨 속성만 나와요. 마법 아이템이 나쁘면 새 베이스로 다시 시작하세요.']],
  p2_regal: [['Magic → rare, adds 1 mod', '마법 → 희귀, 속성 1개 추가'], ['When the magic item has two good mods.', '마법 아이템에 좋은 속성 2개가 있을 때.'], ['Coronation omens choose prefix or suffix.', '즉위 징조로 접두/접미를 고를 수 있어요.']],
  p2_chaos: [['Removes 1 random mod and adds 1 (rare)', '희귀에서 속성 1개 제거 + 1개 추가'], ['Swapping a bad mod, many times.', '나쁜 속성 교체를 여러 번 시도할 때.'], ['Erasure omens pick the side; Whittling removes the lowest-level mod.', '삭제 징조로 쪽을 고르고, 깎아내기는 최저 레벨 속성을 지워요.']],
  p2_exalt: [['Adds 1 random mod to a rare', '희귀에 무작위 속성 1개 추가'], ['Filling open slots.', '빈 자리를 채울 때.'], ['Sinistral/Dextral Exaltation omens choose the side.', '좌측/우측 승격 징조로 쪽을 고를 수 있어요.']],
  p2_alch: [['Normal/magic → rare with 4 random mods', '일반/마법 → 희귀, 무작위 속성 4개'], ['A quick rare to start working on.', '작업을 시작할 희귀를 빠르게 만들 때.'], ['Alchemy omens force max prefixes or suffixes.', '연금술 징조로 접두/접미를 최대로 만들 수 있어요.']],
  p2_annul: [['Removes 1 random mod', '무작위 속성 1개 제거'], ['Clearing a bad mod to try again.', '나쁜 속성을 지우고 다시 시도할 때.'], ['Omen of Light makes it remove only the desecrated mod.', '빛의 징조를 쓰면 훼손된 속성만 지워요.']],
  p2_divine: [['Rerolls the numbers of all mods', '모든 속성 수치를 다시 굴림'], ['Mods are right, rolls are low.', '속성은 맞는데 수치가 낮을 때.'], ['With Omen of Sanctification it multiplies values and locks the item.', '신성화 징조와 쓰면 수치를 곱하고 아이템이 잠겨요.']],
  p2_artificer: [['Adds a rune socket (gloves/boots/helmet 1, body & two-handers 2; Runeforged bases +1)', '룬 소켓 1개 추가 (장갑·장화·투구 1, 갑옷·양손 2, 룬제련 베이스 +1)'], ['Before socketing a rune that changes crafting.', '제작을 바꾸는 룬을 넣기 전에.'], ['Sockets do not use affix slots.', '소켓은 속성 칸을 쓰지 않아요.']],
  p2_rune_serle: [["+1 Suffix Modifier allowed — the item can hold 4 suffixes (7 mods)", '접미사 +1칸 — 접미사 4줄(총 7줄)까지 가능'], ['When every suffix matters (e.g. projectile gloves).', '접미사가 모두 중요한 장비(예: 투사체 장갑)에.'], ['It adds a slot, not a mod: you still have to roll the 4th suffix. Socket it after your key mod is safe.', '칸만 늘 뿐 속성을 주지 않아요. 핵심 속성을 지킨 뒤 넣는 게 안전합니다.']],
  p2_rune_kolr: [['Gloves can roll Marksman mods (+1/+2 Projectile Skills, projectile damage/speed, crit…)', '장갑에 명사수 속성 등장 (+1/+2 투사체 스킬, 투사체 피해·속도, 치명타…)'], ['Required before you can roll +2 Projectile Skills on gloves.', '장갑에 +2 투사체 스킬을 굴리려면 먼저 필요.'], ['Marksman mods are rare in the pool — budget for many Chaos Orbs.', '명사수 속성은 풀에서 드물어요 — 카오스를 넉넉히 준비하세요.']],
  p2_fracture: [['Locks 1 random mod (rare with 4+ mods)', '속성 1개를 영구 고정 (희귀, 4개 이상)'], ['Protecting a valuable mod before risky crafting.', '위험한 제작 전 귀한 속성을 지킬 때.'], ['Random pick — do it with as few mods as allowed.', '무작위라 허용되는 최소 속성 수일 때 쓰세요.']],
  p2_vaal: [['Corrupts: no change / reroll up to 3 mods / enchant / +1 socket', '타락: 무변화 / 최대 3개 재굴림 / 인챈트 / 소켓 +1'], ['Last step gamble on a finished item.', '완성품의 마지막 도박.'], ['Corrupted items can\'t be crafted further.', '타락하면 더는 제작할 수 없어요.']],
  p2_architect: [['Corrupted item: 50% destroy, 50% second enchant', '타락 아이템: 50% 파괴, 50% 두 번째 인챈트'], ['Only on items worth gambling.', '도박할 가치가 있는 아이템에만.'], ['Half the time you lose the item.', '절반은 아이템을 잃어요.']],
  ess2: [['Magic → rare with a guaranteed mod', '마법 → 희귀, 보장 속성 1개'], ['The cheapest reliable way to get one key mod.', '핵심 속성 하나를 확실하게 얻는 가장 싼 방법.'], ['Counts as the item\'s single crafted mod (0.5).', '아이템당 1개뿐인 제작 속성 칸을 차지해요 (0.5).']],
  ess2p: [['Rare: removes a random mod, adds a special guaranteed mod', '희귀: 무작위 속성 제거 + 특수 보장 속성 추가'], ['Endgame: adding a mod you can\'t roll normally.', '엔드게임: 일반적으로 안 나오는 속성을 붙일 때.'], ['Crystallisation omens choose which side gets removed.', '결정화 징조로 지워질 쪽을 고르세요.']],
  alloy: [['Rare: removes a random mod, adds an exclusive crafted mod', '희귀: 무작위 속성 제거 + 전용 제작 속성 추가'], ['Adding Runes of Aldur mods.', '룬의 알두르 속성을 붙일 때.'], ['Shares the single crafted slot with essences.', '정수와 제작 속성 칸을 공유해요.']],
  bone: [['Adds a hidden desecrated mod; reveal 1 of 3', '숨겨진 훼손된 속성 추가, 3개 중 1개 공개'], ['Getting exclusive desecrated mods or a targeted last slot.', '훼손 전용 속성이나 마지막 칸을 노릴 때.'], ['Necromancy omens pick the side; one desecrated mod per item.', '강령술 징조로 쪽 지정. 아이템당 훼손 속성은 1개.']],
  cata: [['Adds catalyst quality to a ring/amulet', '반지/목걸이에 촉매 품질 추가'], ['Boosting mods of one type (e.g. fire).', '한 유형 속성(예: 화염)의 수치를 올릴 때.'], ['With Catalysing Exaltation, an Exalt favours that type.', '촉매화 승격 징조와 쓰면 엑잘티드가 그 유형을 선호해요.']],
};
function key(a) {
  const id = a.id;
  if (D[id]) return id;
  if (/^p2_(trans|aug|regal|chaos|exalt)[gp]$/.test(id)) return id.slice(0, -1);
  if (/^inf_/.test(id)) return 'inf'; if (/^beast_infl_/.test(id)) return 'beast_infl'; if (/^beast_aspect_/.test(id)) return 'beast_aspect';
  if (/^eld_X_/.test(id)) return 'eld_ember'; if (/^eld_E_/.test(id)) return 'eld_ichor';
  if (/^p2_ess_(Perfect|C)_/.test(id)) return 'ess2p'; if (/^p2_ess_/.test(id)) return 'ess2';
  if (/^p2_alloy_/.test(id)) return 'alloy'; if (/^p2_bone_/.test(id)) return 'bone'; if (/^p2_cata_/.test(id)) return 'cata';
  return null;
}
function get(a, lang) { const k = key(a); if (!k) return null; const L = lang === 'ko' ? 1 : 0; return D[k].map(x => x[L]); }
function raw(k, lang) { const L = lang === 'ko' ? 1 : 0; return D[k] ? D[k].map(x => x[L]) : null; }
root.Guide = { get, raw, key };
})(window);
