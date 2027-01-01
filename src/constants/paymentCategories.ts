import { EXPENSE_CATEGORY_LABELS as labels } from "./expenseCategories";

// Rules run on the merchant only. Payment processors do not identify what was bought.
export const paymentProcessors =
  /^(?:네이버페이|카카오페이|토스페이(?:먼츠)?|(?:nhn)?kcp|kg이니시스|나이스페이(?:먼츠)?|결제대행|페이코|스마트로)$/;
export const paymentCategoryRules = [
  {
    label: labels.dining,
    match:
      /스타벅스|starbucks|이디야|메가(?:mgc)?커피|컴포즈커피|투썸플레이스|빽다방|폴바셋|커피빈|파리바게[뜨트]|뚜레쥬르|맥도날드|버거킹|노브랜드버거|맘스터치|롯데리아|서브웨이|써브웨이|배달의민족|배민(?:1|원)|쿠팡이츠|요기요|^(?!.*(?:스터디|키즈|보드게임|애견|만화)카페$).*카페$|(?:커피|베이커리|분식|김밥|국밥|식당|치킨|피자|반점)$/,
  },
  {
    label: labels.food,
    match:
      /이마트(?!24)(?:에브리데이)?|홈플러스|롯데마트|하나로마트|마켓컬리|코스트코|노브랜드(?!버거)|(?:식자재마트|슈퍼마켓|정육점|청과)$/,
  },
  {
    label: labels.transport,
    match:
      /카카오[티t]택시|카카오택시|티머니|캐시비|코레일|한국철도공사|한국도로공사|(?:택시|주차장|주차료|주유소|고속버스|도시철도|지하철)$/,
  },
  {
    label: labels.medical,
    match: /(?:약국|병원|의원|치과|한의원|의료원|내과|정형외과|안과|소아청소년과|이비인후과)$/,
  },
  { label: labels.beauty, match: /(?:미용실|미용원|헤어살롱|헤어샵|네일샵|바버샵)$/ },
  { label: labels.education, match: /(?:학원|교습소|독서실|학습지|스터디카페)$/ },
  { label: labels.leisure, match: /^(?:cgv|씨지브이|메가박스|롯데시네마)/ },
  {
    label: labels.subscription,
    match: /^(?:netflix|넷플릭스|유튜브프리미엄|youtubepremium|디즈니플러스|spotify|스포티파이)$/,
  },
  {
    label: labels.publicUtilities,
    match: /^(?:한국전력공사|한전전기요금|상하수도요금|서울도시가스)$/,
  },
  // Mixed inventories can suggest a starting point but always need review on the first visit.
  {
    label: labels.food,
    match: /^(?:gs25|지에스25|씨유|cu(?:[가-힣]|$)|세븐일레븐|이마트24|편의점)/,
    review: true,
  },
  { label: labels.living, match: /다이소|이케아/, review: true },
  {
    label: labels.shopping,
    match:
      /^(?:쿠팡(?!이츠)|무신사|지마켓|11번가|옥션|네이버쇼핑|올리브영|롯데백화점|현대백화점|신세계백화점)/,
    review: true,
  },
] as const;
