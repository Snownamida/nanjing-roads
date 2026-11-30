[out:json][timeout:180];
area["name"="南京市"]["boundary"="administrative"]->.a;
rel(area.a)["route"~"^(subway|light_rail)$"];
out geom;
node(area.a)["railway"="station"]["station"~"subway|light_rail"];
out;
