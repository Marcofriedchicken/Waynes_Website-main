// Google reviews shown in "What Our Clients Say", in the order listed (newest first, matching Google's "Newest" sort).
// Copied from the Wayne's Detailing Google Maps listing.
// To add one: copy an entry and update the fields.
//   avatar (optional): the reviewer's Google profile picture link; initials show if it's missing or fails to load.
//   profileUrl (optional): the reviewer's Google Maps profile.

export type Review = {
  author_name: string
  rating: number
  text: string
  date: string
  source: string
  avatar?: string
  profileUrl?: string
}

const contrib = (id: string) => `https://www.google.com/maps/contrib/${id}/reviews`

export const reviews: Review[] = [
  {
    author_name: "Melody Tabigne",
    rating: 5,
    text: "Accommodating staff and the owner is nice. Affordable service and detailed work. This place is highly recommended for those who are looking for a carwash area especially in Pasig.",
    date: "December 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a/ACg8ocLTJIVLt6xCSdpVQarQQ9vbUeEhiuyqJdWtiLzzQQhbYDSQyw=s96-c",
    profileUrl: contrib("104866617416037668178"),
  },
  {
    author_name: "jan hymneth tabigne",
    rating: 5,
    text: "Clean and detailed wash",
    date: "December 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a/ACg8ocIBd7UtnfTHY7_vviiKvyTqFvOR9Q6fcG_fYBl9zFJD_pbksw=s96-c",
    profileUrl: contrib("104032732918829764467"),
  },
  {
    author_name: "AR Abrera",
    rating: 5,
    text: "Staff are welcoming, service is 101% 🤙👌",
    date: "December 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a/ACg8ocK__YVcGkE4NZwC44v4PMuNz_xsZgHJDNLGu6VvsjYPYUiY_Q=s96-c",
    profileUrl: contrib("106555552283449075599"),
  },
  {
    author_name: "Gemuel John",
    rating: 5,
    text: "Solid, clean bathroom",
    date: "December 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a-/ALV-UjVwbmmiBG1Fe3lW23E_q9HwTwM7NM5HMY5aBit4gwdfnfaJ4Zk=s96-c",
    profileUrl: contrib("117384183763423505017"),
  },
  {
    author_name: "Damian",
    rating: 5,
    text: "very good service. they removed all the water marks in my car and cleaned it thoroughly. customer service was exceptional. the owner greeted me and explained their services. overall amazing experience, would come again soon!",
    date: "December 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a/ACg8ocK3wiuvnvJh3xCtBlfMZ8FoTB1xz1VfOzZw1aBj_csFBDxJeQ=s96-c",
    profileUrl: contrib("113977448327668356259"),
  },
  {
    author_name: "Millicent Auto",
    rating: 5,
    text: "Superb service, quality car wash. Highly recommended. 🙏🏼😊",
    date: "December 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a-/ALV-UjUAR2g9QaLpKuiEYAJGs_r_MvJYMcR2Ojt7UxmykM2hJfNYzmM=s96-c",
    profileUrl: contrib("106210747248648870712"),
  },
  {
    author_name: "Duwabulan Damlag Amil",
    rating: 5,
    text: "Superb Cleaning!",
    date: "December 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a-/ALV-UjXT9Ol-Z81rgdV7ex577nsXlE_LwLg8jmd43qJ7lru_GyHiFOCQ=s96-c",
    profileUrl: contrib("112609581758463301019"),
  },
  {
    author_name: "JU Ubias",
    rating: 5,
    text: "Had their Premium Wash and was happy with the service. Owner is knowledgeable about car detailing and gives helpful advice. They also offer online booking, which makes scheduling really convenient.",
    date: "November 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a/ACg8ocI8CKQ1QRRE7siQLUxRyN4MXeP8xJ9qAsSvRDYtl8MK_RcZZw=s96-c",
    profileUrl: contrib("100450027880030021512"),
  },
  {
    author_name: "Christian Neil",
    rating: 5,
    text: "I booked a full interior and exterior detail, and my car looks close to brand new again. The crew removed stubborn stains and dust from the vents, seats, and floor mats, while the paint has a deep, clean shine. They communicated clearly, and paid attention to the small details. Definitely worth it and I plan to book again",
    date: "November 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a-/ALV-UjXDLMlVXvww2X8XhrtH6I1fF_nKzWQsxHshq2cBMuNl_hYaF-HE=s96-c",
    profileUrl: contrib("104605474395824577555"),
  },
  {
    author_name: "Eugene Talavera",
    rating: 5,
    text: "Best in Pasig",
    date: "November 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a/ACg8ocIa1_nzhUb2DaSjrlIrTMFPV9-P3r7H4V4G1rDAq5i5E79oPg=s96-c",
    profileUrl: contrib("118061473064095747288"),
  },
  {
    author_name: "Victoria",
    rating: 5,
    text: "Cool website and its very easy to make a booking.. i recommend booking on their website/texting the owner so u dont have to wait when u arrive. The owner is also very friendly and nice, the detailing itself is very nice and clean..",
    date: "November 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a/ACg8ocLWABXwwwTqLmeno_auIZ4_mqev3f7JyrWKJTtetJoLOj2c8A=s96-c",
    profileUrl: contrib("103575462543174640302"),
  },
  {
    author_name: "Aliya Pangulima",
    rating: 5,
    text: "The crew was so professional and friendly. Had my car car washed and ceramic protected. I was so happy with the transformation. It turned my car into a nice looking candy gloss skin! Wow!",
    date: "September 2026",
    source: "Google Review",
    avatar: "https://lh3.googleusercontent.com/a/ACg8ocLrNBA5mOZLoZ0Zuk_eiKYmebzbXuoLgklRrwyvvASkl8JK5g=s96-c",
    profileUrl: contrib("115576436996731735888"),
  },
]
