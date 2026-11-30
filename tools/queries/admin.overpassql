[out:json][timeout:180];
area["name"="南京市"]["boundary"="administrative"]->.a;
rel(area.a)["boundary"="administrative"]["admin_level"="6"];
out geom;
