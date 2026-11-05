function splitCsvRow(row) {
  const fields = [];
  let i = 0;
  while (i <= row.length) {
    if (row[i] === '"') {
      let value = '';
      i++;
      while (i < row.length) {
        if (row[i] === '"' && row[i+1] === '"') { value += '"'; i += 2; }
        else if (row[i] === '"') { i++; break; }
        else value += row[i++];
      }
      fields.push(value);
      if (row[i] === ',') i++;
    } else {
      const start = i;
      while (i < row.length && row[i] !== ',') i++;
      fields.push(row.slice(start, i));
      if (row[i] === ',') i++;
    }
  }
  return fields;
}

const tricky = [
  `"Portable Hole",1,"Artifact",W,"plst","AFR-33",uncommon,null,Owned,Foil,mainboard,false,,,"","",- 1,false,false,"John Stanko"`,
  `"Barbed Spike",2,"Artifact - Equipment",W,"plst","MH2-5",uncommon,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"James Paick"`,
  `"Blasting Station",3,"Artifact",,"plst","5DN-107",uncommon,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Stephen Tappin"`,
  `"Cogwork Librarian",4,"Artifact Creature - Construct",,"plst","CNS-58",common,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Dan Murayama Scott"`,
  `"Phyrexian Metamorph",4,"Artifact Creature - Shapeshifter",U,"pnph","42★",rare,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Jung Park"`,
  `"Noxious Gearhulk",6,"Artifact Creature - Construct",B,"pkld","96p",mythic,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Lius Lasahido"`,
  `"Reckoner Bankbuster",2,"Artifact - Vehicle",,"pneo","255s",rare,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Steve Prescott"`,
  `"Psychomancer",2,"Artifact Creature - Necron Wizard",B,"40k","51",uncommon,null,Owned,Foil,mainboard,false,,,"","",108574,false,false,"Alex Konstad"`,
  `"Baleful Strix",2,"Artifact Creature - Bird",BU,"blc","86",rare,null,Owned,Foil,mainboard,false,,,"","",128293,false,false,"Maxime Minard"`,
  `"Talisman of Dominance",2,"Artifact",BUW,"sld","1053",rare,null,Owned,Etched,mainboard,false,,,"","",-1,false,false,"Dan Frazier"`,
  `"Welding Jar",0,"Artifact",,"2xm","307",uncommon,null,Owned,Foil,mainboard,false,,,"","",82648,false,false,"Mark Brill"`,
  `"Inventors' Fair",0,"Legendary Land",,"kld","247",rare,null,Owned,Foil,mainboard,false,,,"","",61857,false,false,"Jonas De Ro"`,
  `"Shimmer Myr",3,"Artifact Creature - Myr",,"cmr","339",uncommon,null,Owned,Foil,mainboard,false,,,"","",85460,false,false,"Jana Schirmer & Johannes Voss"`,
  `"Ponder",1,"Sorcery",U,"sld","1783",rare,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Wayne Reynolds"`,
  `"Stonecoil Serpent",0,"Artifact Creature - Snake",,"peld","235★",rare,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Mark Poole"`,
  `"Skorpekh Lord",3,"Artifact Creature - Necron Noble",B,"40k","58★",rare,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Adrián Rodríguez Pérez"`,
  `"Daring Archaeologist",4,"Creature - Human Artificer",W,"pdom","13s",rare,null,Owned,Foil,mainboard,false,,,"","",-1,false,false,"Sidharth Chaturvedi"`,
];

let allPass = true;
tricky.forEach((line, i) => {
  const f = splitCsvRow(line);
  const name = (f[0] || '').trim();
  const set  = (f[4] || '').trim().toUpperCase();
  const num  = (f[5] || '').trim();
  const color = (f[3] || '').trim();
  if (!name || !set || !num) {
    console.log(`FAIL [${i}]: name="${name}" set="${set}" num="${num}"`);
    allPass = false;
  } else {
    console.log(`OK  : name="${name}" | set="${set}" | num="${num}" | color="${color}"`);
  }
});
console.log(allPass ? '\nAll cases passed!' : '\nSome cases failed!');
