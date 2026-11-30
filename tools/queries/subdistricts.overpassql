[out:json][timeout:120];
area["name"="南京市"]["boundary"="administrative"]->.a;
rel(area.a)["boundary"="administrative"]["admin_level"="8"];
out geom;
