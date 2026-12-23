//jshint esversion:6

const mongoose = require("mongoose");
const express = require("express");
const bodyParser = require("body-parser");
const _ = require("lodash");
require("dotenv").config();
const app = express();

app.set("view engine", "ejs");
app.use(express.static("public"));
app.use(
  bodyParser.urlencoded({
    extended: true,
  })
);

// Connect to db
main().catch((err) => console.log(err));
async function main() {
  const mongoUrl =
    process.env.REACT_APP_MONGODB_URL || "mongodb://127.0.0.1:27017/todolistDB";
  await mongoose.connect(mongoUrl, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });
}

const itemsSchema = {
  name: String,
  completed: {
    type: Boolean,
    default: false,
  },
};
const Item = mongoose.model("Item", itemsSchema);

const listSchema = {
  name: String,
  items: [itemsSchema],
};
const List = mongoose.model("List", listSchema);

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getTodayKey() {
  return formatDateKey(new Date());
}

function normalizeDateKey(raw) {
  if (typeof raw === "string" && DATE_KEY_RE.test(raw)) {
    const [y, m, d] = raw.split("-").map(Number);
    const parsed = new Date(y, m - 1, d);
    if (
      parsed.getFullYear() === y &&
      parsed.getMonth() === m - 1 &&
      parsed.getDate() === d
    ) {
      return raw;
    }
  }
  return getTodayKey();
}

function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const shifted = new Date(y, m - 1, d + deltaDays);
  return formatDateKey(shifted);
}

function formatDisplayDate(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function normalizeFilter(raw) {
  if (raw === "active" || raw === "completed") {
    return raw;
  }
  return "all";
}

function applyFilter(items, filter) {
  if (filter === "active") {
    return items.filter((item) => !item.completed);
  }
  if (filter === "completed") {
    return items.filter((item) => Boolean(item.completed));
  }
  return items;
}

function listRedirectUrl(listName, filter) {
  const params = new URLSearchParams();
  if (DATE_KEY_RE.test(listName)) {
    if (listName !== getTodayKey()) {
      params.set("date", listName);
    }
    if (filter && filter !== "all") {
      params.set("filter", filter);
    }
    const qs = params.toString();
    return qs ? `/?${qs}` : "/";
  }

  const basePath = "/" + encodeURIComponent(listName);
  return filter && filter !== "all" ? `${basePath}?filter=${filter}` : basePath;
}

app.get("/", (req, res) => {
  const todayKey = getTodayKey();
  const dateKey = normalizeDateKey(req.query.date);
  const filter = normalizeFilter(req.query.filter);

  List.findOne({ name: dateKey }, function (err, foundList) {
    if (err) {
      console.log(err);
      return res.status(500).send("Database error");
    }

    const items = foundList ? foundList.items : [];
    const completedCount = items.filter((item) => item.completed).length;

    res.render("list", {
      listTitle: formatDisplayDate(dateKey),
      listKey: dateKey,
      isDateList: true,
      isToday: dateKey === todayKey,
      dateKey,
      prevDateKey: shiftDateKey(dateKey, -1),
      nextDateKey: shiftDateKey(dateKey, 1),
      basePath: dateKey === todayKey ? "/" : `/?date=${dateKey}`,
      filterJoiner: dateKey === todayKey ? "?" : "&",
      newListItems: applyFilter(items, filter),
      filter,
      activeCount: items.length - completedCount,
      completedCount,
    });
  });
});

app.post("/", function (req, res) {
  const itemName = (req.body.newItem || "").trim();
  const listName = req.body.list || getTodayKey();
  const filter = normalizeFilter(req.body.filter);

  if (!itemName) {
    return res.redirect(listRedirectUrl(listName, filter));
  }

  const item = new Item({
    name: itemName,
    completed: false,
  });

  List.findOne({ name: listName }, function (err, foundList) {
    if (err) {
      console.log(err);
      return res.redirect(listRedirectUrl(listName, filter));
    }

    if (!foundList) {
      const newList = new List({
        name: listName,
        items: [item],
      });
      newList.save(function () {
        res.redirect(listRedirectUrl(listName, filter));
      });
    } else {
      foundList.items.push(item);
      foundList.save(function () {
        res.redirect(listRedirectUrl(listName, filter));
      });
    }
  });
});

app.post("/toggle", function (req, res) {
  const itemId = req.body.itemId;
  const listName = req.body.listName || getTodayKey();
  const filter = normalizeFilter(req.body.filter);

  List.findOne({ name: listName }, function (err, foundList) {
    if (err || !foundList) {
      return res.redirect(listRedirectUrl(listName, filter));
    }
    const target = foundList.items.id(itemId);
    if (target) {
      target.completed = !target.completed;
      foundList.save(function () {
        res.redirect(listRedirectUrl(listName, filter));
      });
    } else {
      res.redirect(listRedirectUrl(listName, filter));
    }
  });
});

app.post("/clear-completed", function (req, res) {
  const listName = req.body.listName || getTodayKey();
  const filter = normalizeFilter(req.body.filter);

  List.findOneAndUpdate(
    { name: listName },
    { $pull: { items: { completed: true } } },
    function (err) {
      if (err) {
        console.log(err);
      }
      res.redirect(listRedirectUrl(listName, filter));
    }
  );
});

app.post("/delete", function (req, res) {
  const checkedItemId = req.body.checkbox;
  const listName = req.body.listName || getTodayKey();
  const filter = normalizeFilter(req.body.filter);

  List.findOneAndUpdate(
    { name: listName },
    { $pull: { items: { _id: checkedItemId } } },
    function (err) {
      if (err) {
        console.log(err);
      }
      res.redirect(listRedirectUrl(listName, filter));
    }
  );
});

app.get("/:customListName", (req, res) => {
  const customListName = _.capitalize(req.params.customListName);
  const filter = normalizeFilter(req.query.filter);

  List.findOne({ name: customListName }, function (err, foundList) {
    if (err) {
      console.log(err);
      return res.status(500).send("Database error");
    }

    const items = foundList ? foundList.items : [];
    const completedCount = items.filter((item) => item.completed).length;

    res.render("list", {
      listTitle: customListName,
      listKey: customListName,
      isDateList: false,
      isToday: false,
      dateKey: getTodayKey(),
      prevDateKey: "",
      nextDateKey: "",
      basePath: "/" + encodeURIComponent(customListName),
      filterJoiner: "?",
      newListItems: applyFilter(items, filter),
      filter,
      activeCount: items.length - completedCount,
      completedCount,
    });
  });
});

let port = process.env.PORT;
if (port == null || port == "") {
  port = 3000;
}

app.listen(port, function () {
  console.log("Server started on port " + port);
});
